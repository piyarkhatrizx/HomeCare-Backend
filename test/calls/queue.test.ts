import { describe, expect, it } from "vitest";
import { addAll, move, remove, toggle } from "@/lib/calls/queue";
import { latestCall } from "@/lib/calls/summary";
import type { CallLog } from "@/lib/data";

describe("queue", () => {
  it("toggle adds to the end and removes on the second click", () => {
    expect(toggle(toggle([], 3), 5)).toEqual([3, 5]);
    expect(toggle([3, 5], 3)).toEqual([5]);
  });
  it("the cap stops additions but never blocks removal", () => {
    const full = [1, 2, 3];
    expect(toggle(full, 4, 3)).toEqual(full);
    expect(toggle(full, 2, 3)).toEqual([1, 3]);
    expect(addAll([1], [1, 2, 3, 4, 5], 3)).toEqual([1, 2, 3]);
  });
  it("addAll keeps the existing order and skips duplicates", () => {
    expect(addAll([9], [3, 9, 4])).toEqual([9, 3, 4]);
  });
  it("move swaps neighbours and ignores the ends and unknown ids", () => {
    expect(move([1, 2, 3], 2, -1)).toEqual([2, 1, 3]);
    expect(move([1, 2, 3], 2, 1)).toEqual([1, 3, 2]);
    expect(move([1, 2, 3], 1, -1)).toEqual([1, 2, 3]);
    expect(move([1, 2, 3], 3, 1)).toEqual([1, 2, 3]);
    expect(move([1, 2, 3], 9, 1)).toEqual([1, 2, 3]);
  });
  it("remove drops one id", () => {
    expect(remove([1, 2, 3], 2)).toEqual([1, 3]);
  });
});

describe("latestCall", () => {
  const call = (id: number, minutesAgo: number, disposition: CallLog["disposition"], notes: string | null = null): CallLog => ({
    id, applicantId: 1, direction: "OUTBOUND", source: "AUTO", disposition, durationSeconds: null, phoneNumber: null, notes, summary: null,
    conversationId: null, startedAt: new Date(Date.now() - minutesAgo * 60000), endedAt: null,
  });
  it("none", () => expect(latestCall([])).toBeNull());
  it("picks the newest and reports in progress until a result or 30 minutes pass", () => {
    expect(latestCall([call(1, 600, "CONNECTED"), call(2, 1, null)])?.state).toBe("in_progress");
    expect(latestCall([call(1, 600, "CONNECTED"), call(2, 40, null)])?.state).toBe("done");
    expect(latestCall([call(1, 5, "VOICEMAIL")])).toMatchObject({ state: "done", disposition: "VOICEMAIL", check: false });
  });
  it("surfaces the check flag", () => {
    expect(latestCall([call(1, 5, "VOICEMAIL", "Check this call: unsure")])?.check).toBe(true);
  });
});
