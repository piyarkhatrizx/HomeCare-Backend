"use server";

import { z } from "zod";
import { writeActivity } from "@/lib/activity";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { findApplicant, insertNote, listNotes, patchNote } from "@/lib/data";
import { refresh } from "@/lib/revalidate";

const body = z.string().trim().min(1, "Write something first").max(2000, "Keep notes under 2000 characters");

export async function addNote(input: { applicantId: number; body: string }): Promise<ActionResult> {
  const parsed = z.object({ applicantId: z.number().int().positive(), body }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  if (!(await findApplicant(parsed.data.applicantId))) return fail("Applicant not found");
  await insertNote({ applicantId: parsed.data.applicantId, body: parsed.data.body, pinned: false, createdAt: new Date() });
  await writeActivity({ applicantId: parsed.data.applicantId, type: "NOTE_ADDED", actor: "Owner" });
  refresh(`/candidates/${parsed.data.applicantId}`);
  return ok();
}

export async function togglePinNote(noteId: number): Promise<ActionResult> {
  if (!Number.isInteger(noteId) || noteId <= 0) return fail("Invalid request");
  const note = (await listNotes()).find((n) => n.id === noteId);
  if (!note) return fail("Note not found");
  await patchNote(noteId, { pinned: !note.pinned });
  refresh(`/candidates/${note.applicantId}`);
  return ok();
}
