import { beforeEach, describe, expect, it, vi } from "vitest";
import { dialTwiml, sayAndHangUp, voiceReadiness } from "@/lib/twilio-voice";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const AUTH = "auth-token";
const BASE = "https://site.test";
const LIVE = {
  TWILIO_MODE: "live", TWILIO_ACCOUNT_SID: "AC123", TWILIO_API_KEY_SID: "SK123", TWILIO_API_KEY_SECRET: "secret",
  TWILIO_TWIML_APP_SID: "AP123", TWILIO_CALLER_ID: "+15550001111", TWILIO_AUTH_TOKEN: AUTH, APP_BASE_URL: BASE,
};

describe("voiceReadiness", () => {
  it("test mode is the default and needs nothing", () => {
    expect(voiceReadiness({})).toEqual({ mock: true, problems: [], ready: true });
  });
  it("live mode lists everything missing", () => {
    expect(voiceReadiness({ TWILIO_MODE: "live" }).problems).toHaveLength(7);
    expect(voiceReadiness(LIVE)).toEqual({ mock: false, problems: [], ready: true });
  });
});

describe("TwiML builders", () => {
  it("dials one number with the caller id and reports back", () => {
    expect(dialTwiml({ to: "+13305550101", callerId: "+15550001111", actionUrl: "https://x/s?callLogId=1&b=2" })).toBe(
      '<Response><Dial callerId="+15550001111" timeout="25" answerOnBridge="true" action="https://x/s?callLogId=1&amp;b=2"><Number>+13305550101</Number></Dial></Response>',
    );
  });
  it("escapes anything that could break out of the XML", () => {
    expect(dialTwiml({ to: '"><Hangup/>', callerId: "x", actionUrl: "y" })).not.toContain("<Hangup/>");
    expect(sayAndHangUp("a <b> & c")).toContain("a &lt;b&gt; &amp; c");
  });
});

describe("GET /api/twilio/token", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    freshProject();
  });

  it("test mode has no token to give", async () => {
    const { GET } = await import("@/app/api/twilio/token/route");
    expect(await (await GET()).json()).toEqual({ mock: true });
  });

  it("live mode with missing settings is a 503 that lists them", async () => {
    vi.stubEnv("TWILIO_MODE", "live");
    const { GET } = await import("@/app/api/twilio/token/route");
    const res = await GET();
    expect(res.status).toBe(503);
    expect((await res.json()).problems).toContain("TWILIO_TWIML_APP_SID is not set");
  });

  it("live mode returns a real token that only allows outgoing calls through our TwiML app, for one hour", async () => {
    for (const [k, v] of Object.entries(LIVE)) vi.stubEnv(k, v);
    const { GET } = await import("@/app/api/twilio/token/route");
    const { token } = await (await GET()).json();
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    expect(payload.iss).toBe("SK123");
    expect(payload.sub).toBe("AC123");
    expect(payload.grants.identity).toBe("owner");
    expect(payload.grants.voice.outgoing.application_sid).toBe("AP123");
    expect(payload.grants.voice.incoming?.allow ?? false).toBe(false);
    expect(payload.exp - payload.iat).toBe(3600);
  });
});

describe("manual call actions", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    freshProject();
  });

  async function load(phone: string | null = "3305550101") {
    const data = await import("@/lib/data");
    const actions = await import("@/app/actions/calls");
    await data.insertApplicant({ firstName: "Ada", lastName: "L", email: "a@x.com", phone, message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    return { data, ...actions };
  }

  it("begin creates an open MANUAL log with the stored number", async () => {
    const { data, beginManualCall } = await load();
    expect(await beginManualCall({ applicantId: 1 })).toEqual({ ok: true, data: { callLogId: 1, mock: true } });
    expect((await data.listCallLogs(1))[0]).toMatchObject({ source: "MANUAL", direction: "OUTBOUND", disposition: null, phoneNumber: "+13305550101" });
  });

  it("begin refuses no phone, an unknown applicant, bad input, and live mode with missing settings", async () => {
    const { beginManualCall } = await load(null);
    expect(await beginManualCall({ applicantId: 1 })).toEqual({ ok: false, error: "This applicant has no dialable phone number" });
    expect(await beginManualCall({ applicantId: 9 })).toEqual({ ok: false, error: "Applicant not found" });
    expect(await beginManualCall({ applicantId: 0 })).toEqual({ ok: false, error: "Invalid request" });
    vi.stubEnv("TWILIO_MODE", "live");
    expect(await beginManualCall({ applicantId: 1 })).toMatchObject({ ok: false, error: "TWILIO_ACCOUNT_SID is not set" });
  });

  it("finish needs an outcome, saves it with notes, and logs the activity once", async () => {
    const { data, beginManualCall, finishManualCall } = await load();
    await beginManualCall({ applicantId: 1 });
    expect(await finishManualCall({ callLogId: 1 } as never)).toEqual({ ok: false, error: "Pick how the call went" });
    expect(await finishManualCall({ callLogId: 1, disposition: "CONNECTED", notes: "  Starts Monday  ", mockDurationSeconds: 42 })).toMatchObject({ ok: true });
    expect((await data.listCallLogs(1))[0]).toMatchObject({ disposition: "CONNECTED", notes: "Starts Monday", durationSeconds: 42 });
    expect((await data.listActivity(1)).filter((r) => r.type === "CALL_LOGGED")).toHaveLength(1);
    expect(await finishManualCall({ callLogId: 1, disposition: "VOICEMAIL" })).toEqual({ ok: false, error: "This call was already saved" });
  });

  it("finish refuses unknown logs and robot-call logs, and live mode ignores a duration the browser claims", async () => {
    const { data, beginManualCall, finishManualCall } = await load();
    expect(await finishManualCall({ callLogId: 5, disposition: "CONNECTED" })).toEqual({ ok: false, error: "Call not found" });
    await data.insertCallLog({ applicantId: 1, direction: "OUTBOUND", source: "AUTO", disposition: null, durationSeconds: null, phoneNumber: null, notes: null, summary: null, conversationId: "c", startedAt: new Date(), endedAt: null });
    expect(await finishManualCall({ callLogId: 1, disposition: "CONNECTED" })).toEqual({ ok: false, error: "Call not found" });
    for (const [k, v] of Object.entries(LIVE)) vi.stubEnv(k, v);
    await beginManualCall({ applicantId: 1 });
    await finishManualCall({ callLogId: 2, disposition: "CONNECTED", mockDurationSeconds: 9999 });
    expect((await data.findCallLog(2))?.durationSeconds).toBeNull();
  });
});

describe("Twilio webhooks (signed)", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    freshProject();
    for (const [k, v] of Object.entries(LIVE)) vi.stubEnv(k, v);
  });

  async function load() {
    const data = await import("@/lib/data");
    const voice = await import("@/app/api/twilio/voice/route");
    const status = await import("@/app/api/twilio/status/route");
    const twilio = (await import("twilio")).default;
    await data.insertApplicant({ firstName: "Ada", lastName: "L", email: "a@x.com", phone: "(330) 555-0101", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    await data.insertApplicant({ firstName: "Bo", lastName: "L", email: "b@x.com", phone: "2165550000", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    const log = await data.insertCallLog({ applicantId: 1, direction: "OUTBOUND", source: "MANUAL", disposition: null, durationSeconds: null, phoneNumber: "+13305550101", notes: null, summary: null, conversationId: null, startedAt: new Date(), endedAt: null });

    const post = (handler: (r: Request) => Promise<Response>, path: string, params: Record<string, string>, sign: string | false = AUTH) => {
      const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
      if (sign) headers["x-twilio-signature"] = twilio.getExpectedTwilioSignature(sign, `${BASE}${path}`, params);
      return handler(new Request(`${BASE}${path}`, { method: "POST", headers, body: new URLSearchParams(params) }));
    };
    return { data, log, voice: (params: Record<string, string>, sign?: string | false) => post(voice.POST, "/api/twilio/voice", params, sign), status: (path: string, params: Record<string, string>, sign?: string | false) => post(status.POST, path, params, sign) };
  }

  it("dials the stored number, attaches the Twilio call to the log, and asks for a report when it ends", async () => {
    const { data, log, voice } = await load();
    const res = await voice({ applicantId: "1", callLogId: String(log.id), CallSid: "CA1", To: "+19998887777" });
    const body = await res.text();
    expect(res.headers.get("content-type")).toBe("text/xml");
    expect(body).toContain("<Number>+13305550101</Number>");
    expect(body).toContain('callerId="+15550001111"');
    expect(body).toContain(`action="${BASE}/api/twilio/status?callLogId=${log.id}"`);
    expect(body).not.toContain("9998887777");
    expect((await data.findCallLog(log.id))?.conversationId).toBe("CA1");
  });

  it("a browser that names a different applicant, a used log or a missing one gets a spoken refusal and nothing is dialed", async () => {
    const { data, log, voice } = await load();
    for (const params of <Record<string, string>[]>[
      { applicantId: "2", callLogId: String(log.id), CallSid: "CA1" },
      { applicantId: "1", callLogId: "99", CallSid: "CA1" },
      { applicantId: "abc", callLogId: String(log.id), CallSid: "CA1" },
      { CallSid: "CA1" },
    ]) {
      const body = await (await voice(params)).text();
      expect(body).toContain("could not be placed");
      expect(body).not.toContain("<Dial");
    }
    expect((await data.findCallLog(log.id))?.conversationId).toBeNull();
    await voice({ applicantId: "1", callLogId: String(log.id), CallSid: "CA1" });
    expect(await (await voice({ applicantId: "1", callLogId: String(log.id), CallSid: "CA2" })).text()).not.toContain("<Dial");
  });

  it("unsigned, wrongly signed, and token-less requests are refused", async () => {
    const { voice, log } = await load();
    const params = { applicantId: "1", callLogId: String(log.id), CallSid: "CA1" };
    expect((await voice(params, false)).status).toBe(401);
    expect((await voice(params, "wrong")).status).toBe(401);
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");
    expect((await voice(params)).status).toBe(401);
  });

  it("the end-of-call report stores Twilio's duration once, and a failed dial is noted", async () => {
    const { data, log, voice, status } = await load();
    await voice({ applicantId: "1", callLogId: String(log.id), CallSid: "CA1" });
    const path = `/api/twilio/status?callLogId=${log.id}`;
    expect((await status(path, { CallSid: "CA1", DialCallStatus: "completed", DialCallDuration: "73" })).status).toBe(200);
    expect(await data.findCallLog(log.id)).toMatchObject({ durationSeconds: 73, summary: null });
    await status(path, { CallSid: "CA1", DialCallStatus: "completed", DialCallDuration: "5" });
    expect((await data.findCallLog(log.id))?.durationSeconds).toBe(73);
  });

  it("a no-answer is recorded as not connected; a report for another call or a bad signature changes nothing", async () => {
    const { data, log, voice, status } = await load();
    await voice({ applicantId: "1", callLogId: String(log.id), CallSid: "CA1" });
    const path = `/api/twilio/status?callLogId=${log.id}`;
    await status(path, { CallSid: "CA-OTHER", DialCallStatus: "completed", DialCallDuration: "99" });
    expect((await status(path, { CallSid: "CA1", DialCallStatus: "completed", DialCallDuration: "99" }, "wrong")).status).toBe(401);
    expect((await data.findCallLog(log.id))?.durationSeconds).toBeNull();
    await status(path, { CallSid: "CA1", DialCallStatus: "no-answer", DialCallDuration: "0" });
    expect(await data.findCallLog(log.id)).toMatchObject({ durationSeconds: 0, summary: "Did not connect (no-answer)." });
  });
});
