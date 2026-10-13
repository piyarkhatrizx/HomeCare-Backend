import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapElevenLabsEvent } from "@/lib/calls/map-event";
import { signBody, verifySignature } from "@/lib/calls/signature";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const SECRET = "whsec_test";
const NOW = 1_800_000_000;

describe("verifySignature", () => {
  const body = '{"a":1}';
  it("accepts a good signature", () => {
    expect(verifySignature(body, signBody(body, SECRET, NOW), SECRET, NOW)).toBe(true);
  });
  it("rejects a changed body, wrong secret, missing header or secret, and garbage", () => {
    const header = signBody(body, SECRET, NOW);
    expect(verifySignature('{"a":2}', header, SECRET, NOW)).toBe(false);
    expect(verifySignature(body, header, "other", NOW)).toBe(false);
    expect(verifySignature(body, null, SECRET, NOW)).toBe(false);
    expect(verifySignature(body, header, undefined, NOW)).toBe(false);
    expect(verifySignature(body, "nonsense", SECRET, NOW)).toBe(false);
    expect(verifySignature(body, "t=abc,v0=00", SECRET, NOW)).toBe(false);
  });
  it("rejects an old (replayed) or far-future timestamp", () => {
    expect(verifySignature(body, signBody(body, SECRET, NOW - 3600), SECRET, NOW)).toBe(false);
    expect(verifySignature(body, signBody(body, SECRET, NOW + 3600), SECRET, NOW)).toBe(false);
    expect(verifySignature(body, signBody(body, SECRET, NOW - 60), SECRET, NOW)).toBe(true);
  });
});

const transcription = (over: Record<string, unknown> = {}) => ({
  type: "post_call_transcription",
  data: {
    conversation_id: "conv_1",
    transcript: [{ role: "agent", message: "Hi!" }, { role: "user", message: "Hello" }],
    analysis: { transcript_summary: "Interested.", data_collection_results: { weekends: { value: "yes" }, car: { value: null } } },
    metadata: { call_duration_secs: 88, termination_reason: "end_call tool" },
    ...over,
  },
});

describe("mapElevenLabsEvent", () => {
  it("connected call: summary plus the answers to your data-collection questions", () => {
    expect(mapElevenLabsEvent(transcription())).toEqual({ conversationId: "conv_1", disposition: "CONNECTED", durationSeconds: 88, summary: "Interested.\nweekends: yes", flagged: false });
  });
  it("nobody spoke, short call: no answer", () => {
    const r = mapElevenLabsEvent(transcription({ transcript: [{ role: "agent", message: "Hi" }], metadata: { call_duration_secs: 6 } }));
    expect(r).toMatchObject({ disposition: "NO_ANSWER", flagged: false });
  });
  it("nobody spoke and the summary says voicemail", () => {
    const r = mapElevenLabsEvent(transcription({ transcript: [{ role: "agent", message: "Hi" }], analysis: { transcript_summary: "The agent left a message on voicemail." } }));
    expect(r).toMatchObject({ disposition: "VOICEMAIL", flagged: false });
  });
  it("nobody spoke, long call, no clue why: voicemail but flagged", () => {
    const r = mapElevenLabsEvent(transcription({ transcript: [], metadata: { call_duration_secs: 40 } }));
    expect(r).toMatchObject({ disposition: "VOICEMAIL", flagged: true });
  });
  it("call_initiation_failure maps busy and no-answer to NO_ANSWER", () => {
    expect(mapElevenLabsEvent({ type: "call_initiation_failure", data: { conversation_id: "c", failure_reason: "busy" } })).toMatchObject({ disposition: "NO_ANSWER", durationSeconds: 0, flagged: false });
    expect(mapElevenLabsEvent({ type: "call_initiation_failure", data: { conversation_id: "c", failure_reason: "unknown" } })).toMatchObject({ flagged: true });
  });
  it("ignores audio events, unknown types, and anything without a conversation id", () => {
    expect(mapElevenLabsEvent({ type: "post_call_audio", data: { conversation_id: "c" } })).toBeNull();
    expect(mapElevenLabsEvent({ type: "post_call_transcription", data: {} })).toBeNull();
    expect(mapElevenLabsEvent(null)).toBeNull();
    expect(mapElevenLabsEvent("x")).toBeNull();
  });
});

describe("POST /api/webhooks/elevenlabs", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    freshProject();
    vi.stubEnv("ELEVENLABS_WEBHOOK_SECRET", SECRET);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  async function load() {
    const data = await import("@/lib/data");
    const { POST } = await import("@/app/api/webhooks/elevenlabs/route");
    const a = await data.insertApplicant({ firstName: "Ada", lastName: "L", email: "a@x.com", phone: "3305550101", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    await data.insertCallLog({ applicantId: a.id, direction: "OUTBOUND", source: "AUTO", disposition: null, durationSeconds: null, phoneNumber: "+13305550101", notes: null, summary: null, conversationId: "conv_1", startedAt: new Date(), endedAt: null });
    const send = (event: unknown, header?: string | null) => {
      const raw = typeof event === "string" ? event : JSON.stringify(event);
      const headers: Record<string, string> = {};
      const sig = header === undefined ? signBody(raw, SECRET) : header;
      if (sig) headers["elevenlabs-signature"] = sig;
      return POST(new Request("http://x/api/webhooks/elevenlabs", { method: "POST", headers, body: raw }));
    };
    return { data, send, applicantId: a.id };
  }

  it("a signed result fills in the call log and writes one activity row", async () => {
    const { data, send, applicantId } = await load();
    expect((await send(transcription())).status).toBe(200);
    const [log] = await data.listCallLogs(applicantId);
    expect(log).toMatchObject({ disposition: "CONNECTED", durationSeconds: 88, summary: "Interested.\nweekends: yes" });
    expect(log.endedAt).toBeInstanceOf(Date);
    const rows = (await data.listActivity(applicantId)).filter((r) => r.type === "CALL_LOGGED");
    expect(rows).toHaveLength(1);
    expect(rows[0].detail).toMatchObject({ disposition: "CONNECTED", source: "AUTO" });
  });

  it("replaying the same event does not duplicate anything or overwrite the first result", async () => {
    const { data, send, applicantId } = await load();
    await send(transcription());
    await send(transcription({ transcript: [], metadata: { call_duration_secs: 3 } }));
    expect((await data.listCallLogs(applicantId))[0].disposition).toBe("CONNECTED");
    expect((await data.listActivity(applicantId)).filter((r) => r.type === "CALL_LOGGED")).toHaveLength(1);
  });

  it("a flagged outcome leaves a check note", async () => {
    const { data, send, applicantId } = await load();
    await send(transcription({ transcript: [], metadata: { call_duration_secs: 40 } }));
    expect((await data.listCallLogs(applicantId))[0].notes).toMatch(/^Check this call/);
  });

  it("refuses a missing, wrong or stale signature and records nothing", async () => {
    const { data, send, applicantId } = await load();
    expect((await send(transcription(), null)).status).toBe(401);
    expect((await send(transcription(), signBody("other body", SECRET))).status).toBe(401);
    expect((await send(transcription(), signBody(JSON.stringify(transcription()), "wrong"))).status).toBe(401);
    expect((await send(transcription(), signBody(JSON.stringify(transcription()), SECRET, 1_000_000))).status).toBe(401);
    expect((await data.listCallLogs(applicantId))[0].disposition).toBeNull();
  });

  it("refuses everything when no secret is configured", async () => {
    const { send } = await load();
    vi.stubEnv("ELEVENLABS_WEBHOOK_SECRET", "");
    expect((await send(transcription())).status).toBe(401);
  });

  it("an unknown conversation id and ignored event types answer 200 and change nothing", async () => {
    const { data, send, applicantId } = await load();
    expect((await send(transcription({ conversation_id: "conv_other" }))).status).toBe(200);
    expect((await send({ type: "post_call_audio", data: { conversation_id: "conv_1", full_audio: "AAAA" } })).status).toBe(200);
    expect((await data.listCallLogs(applicantId))[0].disposition).toBeNull();
  });

  it("signed but invalid JSON is a 400", async () => {
    const { send } = await load();
    expect((await send("{nope")).status).toBe(400);
  });
});

describe("mock results", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    freshProject();
    vi.useFakeTimers();
  });

  it("completes a mock call after the delay, once", async () => {
    const data = await import("@/lib/data");
    const { scheduleMockResult } = await import("@/lib/calls/mock");
    await data.insertCallLog({ applicantId: 1, direction: "OUTBOUND", source: "AUTO", disposition: null, durationSeconds: null, phoneNumber: null, notes: null, summary: null, conversationId: "mock_conv_x", startedAt: new Date(), endedAt: null });
    scheduleMockResult("mock_conv_x", 4000);
    await vi.advanceTimersByTimeAsync(3999);
    expect((await data.listCallLogs())[0].disposition).toBeNull();
    await vi.advanceTimersByTimeAsync(10);
    expect((await data.listCallLogs())[0].disposition).not.toBeNull();
    vi.useRealTimers();
  });

  it("covers all three outcomes across different ids", async () => {
    const { mockOutcome } = await import("@/lib/calls/mock");
    const seen = new Set(Array.from({ length: 40 }, (_, i) => mockOutcome(`mock_conv_${i}`).disposition));
    expect(seen).toEqual(new Set(["CONNECTED", "NO_ANSWER", "VOICEMAIL"]));
    vi.useRealTimers();
  });
});
