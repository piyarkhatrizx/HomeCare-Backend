import { beforeEach, describe, expect, it } from "vitest";
import { freshProject } from "../helpers";

beforeEach(() => {
  freshProject();
});

describe("GET /api/calls/status", () => {
  async function load() {
    const data = await import("@/lib/data");
    const { GET } = await import("@/app/api/calls/status/route");
    const get = (ids: string) => GET(new Request(`http://x/api/calls/status?ids=${ids}`));
    return { data, get };
  }

  it("reports in progress, done, and never-called applicants", async () => {
    const { data, get } = await load();
    const base = { direction: "OUTBOUND" as const, source: "AUTO" as const, durationSeconds: null, phoneNumber: null, notes: null, summary: null, conversationId: null, endedAt: null };
    await data.insertCallLog({ ...base, applicantId: 1, disposition: null, startedAt: new Date() });
    await data.insertCallLog({ ...base, applicantId: 2, disposition: "CONNECTED", durationSeconds: 90, summary: "Good", startedAt: new Date() });
    const { results } = await (await get("1,2,3")).json();
    expect(results).toEqual([
      { applicantId: 1, state: "in_progress", disposition: null, durationSeconds: null, summary: null, check: false },
      { applicantId: 2, state: "done", disposition: "CONNECTED", durationSeconds: 90, summary: "Good", check: false },
      { applicantId: 3, state: null, disposition: null, durationSeconds: null, summary: null, check: false },
    ]);
  });

  it("ignores your own manual calls", async () => {
    const { data, get } = await load();
    await data.insertCallLog({ applicantId: 1, direction: "OUTBOUND", source: "MANUAL", disposition: "CONNECTED", durationSeconds: 5, phoneNumber: null, notes: null, summary: null, conversationId: null, startedAt: new Date(), endedAt: null });
    expect((await (await get("1")).json()).results[0].state).toBeNull();
  });

  it("rejects missing, bad and too many ids", async () => {
    const { get } = await load();
    expect((await get("")).status).toBe(400);
    expect((await get("a,b")).status).toBe(400);
    expect((await get("0")).status).toBe(400);
    expect((await get(Array.from({ length: 21 }, (_, i) => i + 1).join(","))).status).toBe(400);
  });
});
