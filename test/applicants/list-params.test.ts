import { describe, expect, it } from "vitest";
import type { Applicant } from "@/lib/data";
import { parseListParams, queryApplicants } from "@/lib/list-params";

const base: Applicant = {
  id: 1, firstName: "Ada", lastName: "Lovelace", email: "ada@example.com", phone: "3305550101", message: null,
  source: "INDEED", decision: "PENDING", statusId: null, jobId: 1, consentText: null, consentAt: null,
  appliedAt: new Date("2026-10-01T00:00:00Z"), updatedAt: new Date("2026-10-01T00:00:00Z"), archivedAt: null, elevenlabsCallId: null,
  followUpToken: null, followUpChannel: null, followUpQuestion: null, followUpSentAt: null, followUpError: null,
  replyType: null, replyText: null, replyChannel: null, repliedAt: null,
};
const make = (over: Partial<Applicant>): Applicant => ({ ...base, ...over });

const none = parseListParams({});

describe("parseListParams", () => {
  it("defaults to everything", () => {
    expect(none).toEqual({ q: "", decision: null, status: null, source: null, reply: null });
  });
  it("accepts known values case-insensitively and rejects unknown ones", () => {
    expect(parseListParams({ decision: "approved", source: "linkedin", status: "3" })).toMatchObject({ decision: "APPROVED", source: "LINKEDIN", status: 3 });
    expect(parseListParams({ decision: "maybe", source: "tiktok", status: "abc" })).toMatchObject({ decision: null, source: null, status: null });
    expect(parseListParams({ status: "none" }).status).toBe("none");
  });
  it("takes the first of repeated params and trims and caps q", () => {
    expect(parseListParams({ q: [" ada ", "x"] }).q).toBe("ada");
    expect(parseListParams({ q: "x".repeat(500) }).q).toHaveLength(100);
  });
});

describe("queryApplicants", () => {
  const people = [
    make({ id: 1, firstName: "Ada", decision: "APPROVED", appliedAt: new Date("2026-10-03T00:00:00Z") }),
    make({ id: 2, firstName: "Bob", lastName: "Brown", email: "bob@x.com", phone: "(216) 555-0188", decision: "PENDING", appliedAt: new Date("2026-10-01T00:00:00Z"), source: "LINKEDIN" }),
    make({ id: 3, firstName: "Cy", decision: "PENDING", appliedAt: new Date("2026-10-02T00:00:00Z"), statusId: 7 }),
    make({ id: 4, firstName: "Gone", archivedAt: new Date() }),
  ];

  it("hides archived, puts Pending first, then newest first", () => {
    expect(queryApplicants(people, none).map((a) => a.id)).toEqual([3, 2, 1]);
  });
  it("searches name, email and phone digits", () => {
    expect(queryApplicants(people, { ...none, q: "brown" }).map((a) => a.id)).toEqual([2]);
    expect(queryApplicants(people, { ...none, q: "BOB@" }).map((a) => a.id)).toEqual([2]);
    expect(queryApplicants(people, { ...none, q: "216-555" }).map((a) => a.id)).toEqual([2]);
  });
  it("ignores a search with fewer than 3 phone digits", () => {
    expect(queryApplicants(people, { ...none, q: "55" })).toHaveLength(0);
  });
  it("filters by reply: yes, no, other, waiting, not sent", () => {
    const asked = new Date("2026-10-02T00:00:00Z");
    const replies = [
      make({ id: 1, replyType: "YES", followUpSentAt: asked }),
      make({ id: 2, replyType: "NO", followUpSentAt: asked }),
      make({ id: 3, replyType: "OTHER", replyText: "Sat", followUpSentAt: asked }),
      make({ id: 4, followUpSentAt: asked }),
      make({ id: 5 }),
      make({ id: 6, replyType: "YES" }),
    ];
    const ids = (reply: Parameters<typeof queryApplicants>[1]["reply"]) => queryApplicants(replies, { ...none, reply }).map((a) => a.id).sort();
    expect(ids("YES")).toEqual([1, 6]);
    expect(ids("NO")).toEqual([2]);
    expect(ids("OTHER")).toEqual([3]);
    expect(ids("WAITING")).toEqual([4]);
    expect(ids("NONE")).toEqual([5]);
    expect(ids(null)).toHaveLength(6);
  });
  it("parses the reply param", () => {
    expect(parseListParams({ reply: "waiting" }).reply).toBe("WAITING");
    expect(parseListParams({ reply: "maybe" }).reply).toBeNull();
  });
  it("filters by decision, source and status", () => {
    expect(queryApplicants(people, { ...none, decision: "APPROVED" }).map((a) => a.id)).toEqual([1]);
    expect(queryApplicants(people, { ...none, source: "LINKEDIN" }).map((a) => a.id)).toEqual([2]);
    expect(queryApplicants(people, { ...none, status: 7 }).map((a) => a.id)).toEqual([3]);
    expect(queryApplicants(people, { ...none, status: "none" }).map((a) => a.id)).toEqual([2, 1]);
  });
});
