import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toE164 } from "@/lib/phone";
import { freshProject } from "../helpers";

const startCall = vi.fn();
let inFlight = 0;
let maxInFlight = 0;

async function load(opts: { replies?: Record<number, "YES" | "NO" | "OTHER" | null>; phones?: Record<number, string | null> } = {}) {
  vi.doMock("@/lib/elevenlabs", async () => {
    const real = await vi.importActual<typeof import("@/lib/elevenlabs")>("@/lib/elevenlabs");
    return { ...real, startCall };
  });
  const data = await import("@/lib/data");
  const { POST } = await import("@/app/api/calls/initiate/route");
  await data.insertJob({ title: "J", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: "Q" });
  for (let i = 1; i <= 5; i++) {
    const a = await data.insertApplicant({
      firstName: `P${i}`, lastName: "T", email: `p${i}@x.com`, phone: opts.phones && i in opts.phones ? opts.phones[i] : `330555010${i}`,
      message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date(),
    });
    const reply = opts.replies && i in opts.replies ? opts.replies[i] : "YES";
    await data.patchApplicant(a.id, { replyType: reply, replyChannel: reply ? "PAGE" : null });
  }
  const post = (body: unknown) => POST(new Request("http://x/api/calls/initiate", { method: "POST", body: JSON.stringify(body) }));
  return { data, post };
}

beforeEach(() => {
  vi.unstubAllEnvs();
  freshProject();
  inFlight = 0;
  maxInFlight = 0;
  startCall.mockReset().mockImplementation(async () => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, 2));
    inFlight--;
    return { conversationId: `conv_${startCall.mock.calls.length}`, mock: false };
  });
});

afterEach(() => vi.doUnmock("@/lib/elevenlabs"));

describe("toE164", () => {
  it("formats US numbers and rejects the rest", () => {
    expect(toE164("(330) 555-0101")).toBe("+13305550101");
    expect(toE164("+1 330 555 0101")).toBe("+13305550101");
    expect(toE164("12345")).toBeNull();
    expect(toE164(null)).toBeNull();
    expect(toE164("")).toBeNull();
  });
});

describe("POST /api/calls/initiate", () => {
  it("dials only applicants who replied Yes, one at a time and in order, and says why the others were skipped", async () => {
    const { data, post } = await load({ replies: { 2: "NO", 3: "OTHER", 4: null } });
    const res = await (await post({ applicantIds: [1, 2, 3, 4, 5] })).json();
    expect(res.results.map((r: { applicantId: number; ok: boolean }) => [r.applicantId, r.ok])).toEqual([[1, true], [2, false], [3, false], [4, false], [5, true]]);
    expect(res.results[1].error).toBe("Has not replied Yes");
    expect(startCall.mock.calls.map((c) => c[0].applicantId)).toEqual([1, 5]);
    expect(maxInFlight).toBe(1);
    expect(startCall.mock.calls[0][0]).toMatchObject({ toE164: "+13305550101", fullName: "P1 T", firstName: "P1" });
    const logs = await data.listCallLogs();
    expect(logs).toHaveLength(2);
    expect(logs[0]).toMatchObject({ applicantId: 1, source: "AUTO", direction: "OUTBOUND", disposition: null, conversationId: "conv_1", phoneNumber: "+13305550101" });
    expect((await data.findApplicant(1))?.elevenlabsCallId).toBe("conv_1");
  });

  it("a forged id for a pending, declined or unknown applicant dials nobody", async () => {
    const { post } = await load({ replies: { 1: null } });
    const res = await (await post({ applicantIds: [1, 999] })).json();
    expect(res.results.every((r: { ok: boolean }) => !r.ok)).toBe(true);
    expect(startCall).not.toHaveBeenCalled();
  });

  it("skips archived, no-phone and wrong-number applicants", async () => {
    const { data, post } = await load({ phones: { 2: null, 3: "123" } });
    await data.patchApplicant(1, { archivedAt: new Date() });
    await data.insertCallLog({ applicantId: 4, direction: "OUTBOUND", source: "MANUAL", disposition: "WRONG_NUMBER", durationSeconds: 5, phoneNumber: null, notes: null, summary: null, conversationId: null, startedAt: new Date(Date.now() - 3 * 86400000), endedAt: null });
    const res = await (await post({ applicantIds: [1, 2, 3, 4] })).json();
    expect(res.results.map((r: { error: string }) => r.error)).toEqual(["Archived", "No dialable phone number", "No dialable phone number", "Marked wrong number"]);
    expect(startCall).not.toHaveBeenCalled();
  });

  it("a call in the last 24 hours needs an explicit confirm; an older one does not", async () => {
    const { data, post } = await load();
    const call = (applicantId: number, hoursAgo: number) => data.insertCallLog({ applicantId, direction: "OUTBOUND", source: "AUTO", disposition: "NO_ANSWER", durationSeconds: 0, phoneNumber: null, notes: null, summary: null, conversationId: null, startedAt: new Date(Date.now() - hoursAgo * 3600000), endedAt: null });
    await call(1, 2);
    await call(2, 30);
    const first = await (await post({ applicantIds: [1, 2] })).json();
    expect(first.results[0]).toMatchObject({ ok: false, needsConfirm: true });
    expect(first.results[1]).toMatchObject({ ok: true });
    const confirmed = await (await post({ applicantIds: [1], confirmRecentIds: [1] })).json();
    expect(confirmed.results[0]).toMatchObject({ ok: true });
  });

  it("refuses a second call while one is in progress", async () => {
    const { post } = await load();
    await post({ applicantIds: [1] });
    const again = await (await post({ applicantIds: [1], confirmRecentIds: [1] })).json();
    expect(again.results[0]).toEqual({ applicantId: 1, ok: false, error: "A call is already in progress" });
  });

  it("de-duplicates repeated ids", async () => {
    const { post } = await load();
    await post({ applicantIds: [1, 1, 1] });
    expect(startCall).toHaveBeenCalledTimes(1);
  });

  it("rejects more than 20, empty, and malformed bodies", async () => {
    const { post } = await load();
    expect((await post({ applicantIds: Array.from({ length: 21 }, (_, i) => i + 1) })).status).toBe(400);
    expect((await post({ applicantIds: [] })).status).toBe(400);
    expect((await post({ applicantIds: ["1"] })).status).toBe(400);
    expect((await post({})).status).toBe(400);
    expect((await (await import("@/app/api/calls/initiate/route")).POST(new Request("http://x", { method: "POST", body: "{nope" }))).status).toBe(400);
  });

  it("one failed call is reported and the queue carries on", async () => {
    const { data, post } = await load();
    const { ElevenLabsError } = await import("@/lib/elevenlabs");
    startCall.mockRejectedValueOnce(new ElevenLabsError("Agent is busy"));
    const res = await (await post({ applicantIds: [1, 2] })).json();
    expect(res.results[0]).toEqual({ applicantId: 1, ok: false, error: "Agent is busy" });
    expect(res.results[1].ok).toBe(true);
    expect(await data.listCallLogs()).toHaveLength(1);
  });

  it("live mode with missing settings answers 503 and dials nobody", async () => {
    vi.stubEnv("ELEVENLABS_MODE", "live");
    const { post } = await load();
    const res = await post({ applicantIds: [1] });
    expect(res.status).toBe(503);
    expect((await res.json()).problems).toContain("ELEVENLABS_API_KEY is not set");
    expect(startCall).not.toHaveBeenCalled();
  });
});
