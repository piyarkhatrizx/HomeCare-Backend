import { beforeEach, describe, expect, it, vi } from "vitest";
import { emailContent, smsBody } from "@/lib/follow-up/message";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const person = { firstName: "Ada", lastName: "L", email: "ada@x.com", phone: "3305550101", source: "INDEED" as const };
const sms = vi.fn();
const email = vi.fn();

async function load(channel: "OFF" | "PAGE" | "TEXT" | "EMAIL", opts: { question?: string | null } = {}) {
  vi.doMock("@/lib/follow-up/sms", () => ({ sendSms: sms, SendError: class SendError extends Error {} }));
  vi.doMock("@/lib/follow-up/email", () => ({ sendEmail: email }));
  const data = await import("@/lib/data");
  const send = await import("@/lib/follow-up/send");
  const intake = await import("@/lib/intake");
  await data.insertJob({
    title: "Caregiver", location: null, description: null, status: "OPEN",
    followUpChannel: channel, followUpQuestion: opts.question === undefined ? "Can you work weekends?" : opts.question,
  });
  return { data, send, intake };
}

beforeEach(() => {
  vi.unstubAllEnvs();
  freshProject();
  sms.mockReset().mockResolvedValue({ mock: true });
  email.mockReset().mockResolvedValue({ mock: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("APP_BASE_URL", "https://site.test/");
});

describe("sendFollowUp: text", () => {
  it("texts the applicant a message with their private link and records it", async () => {
    const { data, send, intake } = await load("TEXT");
    const { applicantId } = await intake.intakeApplicant(person);
    const token = (await data.findApplicant(applicantId))!.followUpToken!;
    expect(await send.sendFollowUp(applicantId)).toEqual({ ok: true, data: { channel: "TEXT", mock: true } });
    expect(sms).toHaveBeenCalledWith({
      to: "3305550101",
      body: `Hi Ada, thanks for applying for Caregiver. Can you work weekends? Reply YES or NO, or answer here: https://site.test/reply/${token}`,
    });
    expect(await data.findApplicant(applicantId)).toMatchObject({ followUpChannel: "TEXT", followUpQuestion: "Can you work weekends?", followUpError: null });
    expect((await data.findApplicant(applicantId))?.followUpSentAt).toBeInstanceOf(Date);
    expect((await data.listActivity(applicantId)).map((r) => r.type)).toContain("FOLLOW_UP_SENT");
  });

  it("fails clearly, and does not call Twilio, when the applicant has no phone", async () => {
    const { data, send } = await load("TEXT");
    const a = await data.insertApplicant({ firstName: "N", lastName: "P", email: "n@x.com", phone: null, message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    expect(await send.sendFollowUp(a.id)).toEqual({ ok: false, error: "This applicant has no phone number" });
    expect(sms).not.toHaveBeenCalled();
    expect((await data.findApplicant(a.id))?.followUpError).toBe("This applicant has no phone number");
  });

  it("keeps the application, stores the error and logs a failure when Twilio fails; resend then succeeds and clears it", async () => {
    const { data, send, intake } = await load("TEXT");
    const { applicantId } = await intake.intakeApplicant(person);
    sms.mockRejectedValueOnce(new Error("Twilio is down"));
    expect(await send.sendFollowUp(applicantId)).toEqual({ ok: false, error: "Twilio is down" });
    expect(await data.findApplicant(applicantId)).toMatchObject({ followUpError: "Twilio is down", followUpSentAt: null });
    expect((await data.listActivity(applicantId)).map((r) => r.type)).toContain("FOLLOW_UP_FAILED");
    expect(await send.sendFollowUp(applicantId)).toMatchObject({ ok: true });
    expect((await data.findApplicant(applicantId))?.followUpError).toBeNull();
  });

  it("live mode with missing settings fails before sending anything", async () => {
    vi.stubEnv("SMS_MODE", "live");
    vi.stubEnv("APP_BASE_URL", "");
    const { send, intake } = await load("TEXT");
    const { applicantId } = await intake.intakeApplicant(person);
    const result = await send.sendFollowUp(applicantId);
    expect(result).toMatchObject({ ok: false });
    expect(sms).not.toHaveBeenCalled();
  });
});

describe("sendFollowUp: email", () => {
  it("emails Yes, No and Other links; the question is escaped", async () => {
    const { data, send, intake } = await load("EMAIL", { question: "Weekends <b>&</b>?" });
    const { applicantId } = await intake.intakeApplicant(person);
    const token = (await data.findApplicant(applicantId))!.followUpToken!;
    await send.sendFollowUp(applicantId);
    const arg = email.mock.calls[0][0];
    expect(arg.to).toBe("ada@x.com");
    expect(arg.subject).toBe("A quick question about your application");
    expect(arg.text).toContain(`https://site.test/reply/${token}?a=yes`);
    expect(arg.text).toContain(`https://site.test/reply/${token}?a=no`);
    expect(arg.html).toContain("Weekends &lt;b&gt;&amp;&lt;/b&gt;?");
    expect(arg.html).not.toContain("<b>&</b>");
    expect(sms).not.toHaveBeenCalled();
  });
});

describe("channels that never send automatically", () => {
  it("OFF and PAGE send nothing", async () => {
    for (const channel of ["OFF", "PAGE"] as const) {
      freshProject();
      const { send, intake } = await load(channel);
      const { applicantId } = await intake.intakeApplicant(person);
      await send.sendFollowUpIfConfigured(applicantId);
      expect(await send.sendFollowUp(applicantId)).toEqual({ ok: false, error: "Follow-up is not set to text or email" });
    }
    expect(sms).not.toHaveBeenCalled();
    expect(email).not.toHaveBeenCalled();
  });

  it("no question typed yet is a clear error", async () => {
    const { send, intake } = await load("TEXT", { question: null });
    const { applicantId } = await intake.intakeApplicant(person);
    expect(await send.sendFollowUp(applicantId)).toEqual({ ok: false, error: "Type the follow-up question in Settings first" });
  });
});

describe("POST /api/apply with TEXT", () => {
  it("texts a new applicant once, never a repeat, and a send failure does not break the application", async () => {
    const { data } = await load("TEXT");
    const { POST } = await import("@/app/api/apply/route");
    const send = () => POST(new Request("http://x/api/apply", { method: "POST", body: JSON.stringify({ ...person, firstName: "Ada", lastName: "L" }) }));
    expect(await (await send()).json()).toEqual({ ok: true });
    await send();
    expect(sms).toHaveBeenCalledTimes(1);

    sms.mockRejectedValueOnce(new Error("boom"));
    const res = await POST(new Request("http://x/api/apply", { method: "POST", body: JSON.stringify({ firstName: "B", lastName: "C", email: "b@x.com", phone: "2165550000" }) }));
    expect(res.status).toBe(201);
    expect(await data.listApplicants()).toHaveLength(2);
  });
});

describe("resendFollowUp action", () => {
  it("resends and rejects bad ids", async () => {
    const { send, intake } = await load("TEXT");
    const { resendFollowUp } = await import("@/app/actions/follow-up");
    const { applicantId } = await intake.intakeApplicant(person);
    expect(await resendFollowUp(applicantId)).toMatchObject({ ok: true });
    expect(await resendFollowUp(-1)).toEqual({ ok: false, error: "Invalid request" });
    expect(await resendFollowUp(99)).toEqual({ ok: false, error: "Applicant not found" });
    void send;
  });
});

describe("message builders", () => {
  it("email links keep the Yes and No pre-selects", () => {
    const m = emailContent({ firstName: "", jobTitle: "J", question: "Q?", link: "https://x/reply/t" });
    expect(m.text).toContain("Hi there,");
    expect(m.text).toContain("https://x/reply/t?a=yes");
  });
  it("sms uses the fixed wording", () => {
    expect(smsBody({ firstName: "A", jobTitle: "J", question: "Q?", link: "L" })).toBe("Hi A, thanks for applying for J. Q? Reply YES or NO, or answer here: L");
  });
});
