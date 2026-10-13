import { beforeEach, describe, expect, it, vi } from "vitest";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const person = { firstName: "Ada", lastName: "L", email: "ada@x.com", phone: "3305550101", source: "INDEED" as const };

async function load(channel: "OFF" | "PAGE" | "TEXT" | "EMAIL" = "PAGE") {
  const data = await import("@/lib/data");
  const intake = await import("@/lib/intake");
  const reply = await import("@/lib/follow-up/reply");
  const route = await import("@/app/api/reply/route");
  await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: channel, followUpQuestion: "Can you work weekends?" });
  const post = (body: unknown) => route.POST(new Request("http://x/api/reply", { method: "POST", body: JSON.stringify(body) }));
  return { data, intake, reply, post };
}

beforeEach(() => {
  freshProject();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("recordReply", () => {
  it("records Yes, then the latest answer wins, and each one is logged", async () => {
    const { data, intake, reply } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    await reply.recordReply({ applicantId, type: "YES", channel: "PAGE" });
    await reply.recordReply({ applicantId, type: "NO", channel: "TEXT" });
    expect(await data.findApplicant(applicantId)).toMatchObject({ replyType: "NO", replyChannel: "TEXT", replyText: null });
    const log = (await data.listActivity(applicantId)).filter((r) => r.type === "REPLY_RECORDED");
    expect(log.map((r) => r.detail.type)).toEqual(["YES", "NO"]);
  });

  it("Other needs text, trims it, and caps it at 500", async () => {
    const { data, intake, reply } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    expect(await reply.recordReply({ applicantId, type: "OTHER", text: "  ", channel: "PAGE" })).toEqual({ ok: false, error: "Type your answer first" });
    expect(await reply.recordReply({ applicantId, type: "OTHER", text: "x".repeat(501), channel: "PAGE" })).toMatchObject({ ok: false });
    await reply.recordReply({ applicantId, type: "OTHER", text: "  Only Saturdays  ", channel: "PAGE" });
    expect(await data.findApplicant(applicantId)).toMatchObject({ replyType: "OTHER", replyText: "Only Saturdays" });
  });

  it("Yes and No discard any text", async () => {
    const { data, intake, reply } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    await reply.recordReply({ applicantId, type: "YES", text: "ignored", channel: "PAGE" });
    expect((await data.findApplicant(applicantId))?.replyText).toBeNull();
  });

  it("keeps the question as it was asked after the question is edited", async () => {
    const { data, intake, reply } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    await reply.recordReply({ applicantId, type: "YES", channel: "PAGE" });
    await data.patchJob(1, { followUpQuestion: "A different question?" });
    await reply.recordReply({ applicantId, type: "NO", channel: "PAGE" });
    expect((await data.findApplicant(applicantId))?.followUpQuestion).toBe("Can you work weekends?");
  });

  it("rejects bad types, channels and unknown applicants", async () => {
    const { intake, reply } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    expect(await reply.recordReply({ applicantId, type: "MAYBE", channel: "PAGE" })).toMatchObject({ ok: false });
    expect(await reply.recordReply({ applicantId, type: "YES", channel: "FAX" as never })).toMatchObject({ ok: false });
    expect(await reply.recordReply({ applicantId: 99, type: "YES", channel: "PAGE" })).toEqual({ ok: false, error: "Applicant not found" });
  });
});

describe("POST /api/reply", () => {
  it("saves with a valid token", async () => {
    const { data, intake, post } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    const token = (await data.findApplicant(applicantId))!.followUpToken!;
    expect((await post({ token, type: "YES" })).status).toBe(200);
    expect((await data.findApplicant(applicantId))?.replyType).toBe("YES");
  });

  it("an unknown token gets a generic 404 and records nothing", async () => {
    const { data, intake, post } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    const res = await post({ token: "x".repeat(43), type: "YES" });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "This link is not valid" });
    expect((await data.findApplicant(applicantId))?.replyType).toBeNull();
  });

  it("400 for a missing token, bad type, or Other without text", async () => {
    const { data, intake, post } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    const token = (await data.findApplicant(applicantId))!.followUpToken!;
    expect((await post({ type: "YES" })).status).toBe(400);
    expect((await post({ token, type: "MAYBE" })).status).toBe(400);
    expect((await post({ token, type: "OTHER" })).status).toBe(400);
  });

  it("only POST exists, so opening a link can never record an answer", async () => {
    const route = await import("@/app/api/reply/route");
    expect(Object.keys(route).filter((k) => /^(GET|PUT|PATCH|DELETE)$/.test(k))).toEqual([]);
  });
});

describe("intake and the PAGE channel", () => {
  it("a new applicant gets the question and token; the question is snapshotted and logged", async () => {
    const { data, intake } = await load("PAGE");
    const result = await intake.intakeApplicant(person);
    expect(result.followUp).toMatchObject({ question: "Can you work weekends?" });
    expect(result.followUp?.token).toHaveLength(43);
    expect(await data.findApplicant(result.applicantId)).toMatchObject({ followUpChannel: "PAGE", followUpQuestion: "Can you work weekends?" });
    expect((await data.listActivity(result.applicantId)).map((r) => r.type)).toContain("FOLLOW_UP_SENT");
  });

  it("a repeat applicant is not handed a token", async () => {
    const { intake } = await load("PAGE");
    await intake.intakeApplicant(person);
    expect((await intake.intakeApplicant(person)).followUp).toBeNull();
  });

  it("OFF, TEXT and EMAIL return nothing on the page", async () => {
    for (const channel of ["OFF", "TEXT", "EMAIL"] as const) {
      freshProject();
      const { intake } = await load(channel);
      expect((await intake.intakeApplicant(person)).followUp).toBeNull();
    }
  });

  it("the apply route returns the follow-up only for PAGE and new applicants", async () => {
    const { data } = await load("PAGE");
    const { POST } = await import("@/app/api/apply/route");
    const send = () => POST(new Request("http://x/api/apply", { method: "POST", body: JSON.stringify({ ...person, firstName: "Ada", lastName: "L", email: "ada@x.com" }) }));
    const first = await (await send()).json();
    expect(first.followUp.token).toHaveLength(43);
    expect(first.followUp.question).toBe("Can you work weekends?");
    expect(await (await send()).json()).toEqual({ ok: true });
    expect(await data.listApplicants()).toHaveLength(1);
  });
});
