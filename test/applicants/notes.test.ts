import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Note } from "@/lib/data";
import { sortNotes } from "@/lib/notes";
import { describeActivity } from "@/lib/timeline";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

async function load() {
  const data = await import("@/lib/data");
  const actions = await import("@/app/actions/notes");
  await data.insertApplicant({
    firstName: "Ada", lastName: "L", email: "a@x.com", phone: "3305550101", message: null, source: "INDEED",
    jobId: 1, consentText: null, consentAt: null, appliedAt: new Date(),
  });
  return { data, ...actions };
}

beforeEach(() => {
  freshProject();
});

describe("notes", () => {
  it("adds a trimmed note and logs it", async () => {
    const { data, addNote } = await load();
    expect(await addNote({ applicantId: 1, body: "  Prefers text  " })).toMatchObject({ ok: true });
    expect((await data.listNotes(1))[0]).toMatchObject({ body: "Prefers text", pinned: false });
    expect((await data.listActivity(1))[0].type).toBe("NOTE_ADDED");
  });

  it("rejects empty, over-long and orphan notes", async () => {
    const { addNote } = await load();
    expect(await addNote({ applicantId: 1, body: "   " })).toEqual({ ok: false, error: "Write something first" });
    expect(await addNote({ applicantId: 1, body: "x".repeat(2001) })).toMatchObject({ ok: false });
    expect(await addNote({ applicantId: 9, body: "hi" })).toEqual({ ok: false, error: "Applicant not found" });
  });

  it("2000 characters is allowed", async () => {
    const { addNote } = await load();
    expect(await addNote({ applicantId: 1, body: "x".repeat(2000) })).toMatchObject({ ok: true });
  });

  it("pins and unpins", async () => {
    const { data, addNote, togglePinNote } = await load();
    await addNote({ applicantId: 1, body: "a" });
    await togglePinNote(1);
    expect((await data.listNotes(1))[0].pinned).toBe(true);
    await togglePinNote(1);
    expect((await data.listNotes(1))[0].pinned).toBe(false);
    expect(await togglePinNote(99)).toEqual({ ok: false, error: "Note not found" });
  });
});

describe("sortNotes", () => {
  const n = (id: number, pinned: boolean, day: number): Note => ({ id, applicantId: 1, body: "", pinned, createdAt: new Date(2026, 9, day) });
  it("puts pinned first, then newest first", () => {
    expect(sortNotes([n(1, false, 1), n(2, true, 2), n(3, false, 3), n(4, true, 1)]).map((x) => x.id)).toEqual([2, 4, 3, 1]);
  });
});

describe("describeActivity", () => {
  it("reads each known type and survives unknown ones", () => {
    expect(describeActivity({ type: "APPLICATION_CREATED", detail: { source: "INDEED" } })).toBe("Applied via Indeed");
    expect(describeActivity({ type: "DECISION_CHANGED", detail: { from: "PENDING", to: "APPROVED" } })).toBe("Decision: Pending → Approved");
    expect(describeActivity({ type: "STATUS_CHANGED", detail: { from: null, to: "Interview set" } })).toBe("Status: none → Interview set");
    expect(describeActivity({ type: "SOMETHING_NEW", detail: {} })).toBe("Something new");
    expect(describeActivity({ type: "REAPPLIED", detail: {} })).toBe("Applied again via the apply page");
  });
});
