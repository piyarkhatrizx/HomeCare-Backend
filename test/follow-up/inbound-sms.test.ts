import { beforeEach, describe, expect, it, vi } from "vitest";
import { classifyTextReply } from "@/lib/follow-up/classify";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const TOKEN = "test-auth-token";
const BASE = "https://site.test";

describe("classifyTextReply", () => {
  it.each([
    ["YES", "YES"], ["y", "YES"], ["Yes!", "YES"], ["  yes  ", "YES"],
    ["no", "NO"], ["N", "NO"], ["No.", "NO"],
    ["maybe later", "OTHER"], ["Only Saturdays", "OTHER"], ["yes but not nights", "OTHER"],
  ])("%s -> %s", (body, type) => {
    expect(classifyTextReply(body)?.type).toBe(type);
  });
  it("keeps the words of an Other answer, capped at 500", () => {
    expect(classifyTextReply("  Only Saturdays ")?.text).toBe("Only Saturdays");
    expect(classifyTextReply("x".repeat(900))?.text).toHaveLength(500);
  });
  it("ignores empty text and carrier keywords", () => {
    for (const body of ["", "   ", "STOP", "stop", "Unsubscribe", "HELP", "START"]) expect(classifyTextReply(body)).toBeNull();
  });
});

describe("POST /api/twilio/sms", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    freshProject();
    vi.stubEnv("TWILIO_AUTH_TOKEN", TOKEN);
    vi.stubEnv("APP_BASE_URL", BASE);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  async function load() {
    const data = await import("@/lib/data");
    const { POST } = await import("@/app/api/twilio/sms/route");
    const twilio = (await import("twilio")).default;
    await data.insertJob({ title: "J", location: null, description: null, status: "OPEN", followUpChannel: "TEXT", followUpQuestion: "Weekends?" });
    const asked = await data.insertApplicant({ firstName: "Ada", lastName: "L", email: "a@x.com", phone: "(330) 555-0101", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    await data.patchApplicant(asked.id, { followUpChannel: "TEXT", followUpQuestion: "Weekends?", followUpSentAt: new Date() });
    const notAsked = await data.insertApplicant({ firstName: "Bo", lastName: "L", email: "b@x.com", phone: "2165550000", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });

    const send = (params: Record<string, string>, opts: { sign?: boolean; token?: string } = {}) => {
      const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
      if (opts.sign !== false) headers["x-twilio-signature"] = twilio.getExpectedTwilioSignature(opts.token ?? TOKEN, `${BASE}/api/twilio/sms`, params);
      return POST(new Request(`${BASE}/api/twilio/sms`, { method: "POST", headers, body: new URLSearchParams(params) }));
    };
    return { data, send, asked, notAsked };
  }

  it("records YES from a known number, whatever its formatting", async () => {
    const { data, send, asked } = await load();
    const res = await send({ From: "+13305550101", Body: "Yes" });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("<Response/>");
    expect(await data.findApplicant(asked.id)).toMatchObject({ replyType: "YES", replyChannel: "TEXT" });
  });

  it("records Other with their words", async () => {
    const { data, send, asked } = await load();
    await send({ From: "+13305550101", Body: "Only Saturdays" });
    expect(await data.findApplicant(asked.id)).toMatchObject({ replyType: "OTHER", replyText: "Only Saturdays" });
  });

  it("refuses a missing or wrong signature and records nothing", async () => {
    const { data, send, asked } = await load();
    expect((await send({ From: "+13305550101", Body: "Yes" }, { sign: false })).status).toBe(401);
    expect((await send({ From: "+13305550101", Body: "Yes" }, { token: "wrong" })).status).toBe(401);
    expect((await data.findApplicant(asked.id))?.replyType).toBeNull();
  });

  it("refuses everything when no auth token is configured", async () => {
    const { send } = await load();
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");
    expect((await send({ From: "+13305550101", Body: "Yes" })).status).toBe(401);
  });

  it("ignores unknown numbers, people we never asked, STOP, and empty texts (still 200 so Twilio does not retry)", async () => {
    const { data, send, asked, notAsked } = await load();
    for (const params of <Record<string, string>[]>[
      { From: "+19995550000", Body: "Yes" },
      { From: "+12165550000", Body: "Yes" },
      { From: "+13305550101", Body: "STOP" },
      { From: "+13305550101", Body: "" },
      { Body: "Yes" },
    ]) expect((await send(params)).status).toBe(200);
    expect((await data.findApplicant(asked.id))?.replyType).toBeNull();
    expect((await data.findApplicant(notAsked.id))?.replyType).toBeNull();
  });
});
