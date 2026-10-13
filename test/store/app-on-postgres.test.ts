import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPgStore } from "@/lib/store/postgres";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

/** The whole app logic, running on real Postgres instead of CSV files. */
beforeEach(async () => {
  freshProject();
  const db = new PGlite();
  await db.exec(fs.readFileSync("supabase/migrations/0001_init.sql", "utf8"));
  const pgStore = createPgStore({ query: (text, params) => db.query(text, params as unknown[]) as never });
  vi.doMock("@/lib/store", () => ({ store: pgStore }));
});

describe("app flows on Postgres", () => {
  it("apply, dedupe, answer, decide, status, note, robot call and webhook all work", async () => {
    const data = await import("@/lib/data");
    const { intakeApplicant } = await import("@/lib/intake");
    const { recordReply } = await import("@/lib/follow-up/reply");
    const { setDecision } = await import("@/app/actions/decision");
    const { createStatus, setApplicantStatus } = await import("@/app/actions/statuses");
    const { addNote } = await import("@/app/actions/notes");
    const { recordCallResult } = await import("@/lib/calls/result");
    const { checkEligibility } = await import("@/lib/calls/eligibility");

    await data.insertJob({ title: "Caregiver", location: "Akron", description: null, status: "OPEN", followUpChannel: "PAGE", followUpQuestion: "Weekends?" });
    const person = { firstName: "Ada", lastName: "L", email: "Ada@Example.com", phone: "(330) 555-0101", source: "INDEED" as const };

    const first = await intakeApplicant(person);
    expect(first).toMatchObject({ isNew: true });
    expect(first.followUp?.token).toHaveLength(43);
    const again = await intakeApplicant({ ...person, email: "other@example.com", phone: "330-555-0101" });
    expect(again).toMatchObject({ isNew: false, applicantId: first.applicantId });
    const burst = await Promise.all(Array.from({ length: 10 }, () => intakeApplicant(person)));
    expect(burst.every((r) => !r.isNew)).toBe(true);
    expect(await data.listApplicants()).toHaveLength(1);

    const id = first.applicantId;
    expect(await recordReply({ applicantId: id, type: "YES", channel: "PAGE" })).toMatchObject({ ok: true });
    expect(await setDecision({ applicantId: id, decision: "APPROVED" })).toMatchObject({ ok: true });
    await createStatus({ label: "Interview set", color: "green" });
    expect(await setApplicantStatus({ applicantId: id, statusId: 1 })).toMatchObject({ ok: true });
    expect(await addNote({ applicantId: id, body: "Prefers text" })).toMatchObject({ ok: true });

    const a = (await data.findApplicant(id))!;
    expect(a).toMatchObject({ decision: "APPROVED", statusId: 1, replyType: "YES", followUpQuestion: "Weekends?", email: "ada@example.com" });
    expect(a.appliedAt).toBeInstanceOf(Date);
    expect(await data.findApplicantByToken(a.followUpToken!)).toMatchObject({ id });

    expect(checkEligibility(a, []).ok).toBe(true);
    await data.insertCallLog({ applicantId: id, direction: "OUTBOUND", source: "AUTO", disposition: null, durationSeconds: null, phoneNumber: "+13305550101", notes: null, summary: null, conversationId: "conv_1", startedAt: new Date(), endedAt: null });
    expect(await recordCallResult({ conversationId: "conv_1", disposition: "CONNECTED", durationSeconds: 60, summary: "Good", flagged: false })).toBe("recorded");
    expect(await recordCallResult({ conversationId: "conv_1", disposition: "VOICEMAIL", durationSeconds: 1, summary: null, flagged: false })).toBe("duplicate");

    const types = (await data.listActivity(id)).map((r) => r.type);
    expect(types).toEqual(expect.arrayContaining(["APPLICATION_CREATED", "REPLY_RECORDED", "DECISION_CHANGED", "STATUS_CHANGED", "NOTE_ADDED", "CALL_LOGGED"]));
    expect(await data.listCallLogs(id)).toMatchObject([{ disposition: "CONNECTED", durationSeconds: 60 }]);
  });
});
