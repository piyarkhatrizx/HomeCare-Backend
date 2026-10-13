"use server";

import { z } from "zod";
import { writeActivity } from "@/lib/activity";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { findApplicant, insertStatus, listApplicants, listStatuses, patchApplicant, patchStatus, removeStatus } from "@/lib/data";
import { STATUS_COLORS } from "@/lib/palette";
import { refresh } from "@/lib/revalidate";

const label = z.string().trim().min(1, "Name is required").max(40, "Keep the name under 40 characters");
const color = z.enum(STATUS_COLORS, { error: "Pick one of the colors" });
const id = z.number().int().positive();

const pages = () => refresh("/settings/statuses", "/applicants");

async function labelTaken(name: string, exceptId?: number) {
  return (await listStatuses()).some((s) => s.id !== exceptId && s.label.toLowerCase() === name.toLowerCase());
}

export async function createStatus(input: { label: string; color: string }): Promise<ActionResult> {
  const parsed = z.object({ label, color }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  if (await labelTaken(parsed.data.label)) return fail("A status with that name already exists");
  const all = await listStatuses();
  await insertStatus({ ...parsed.data, order: Math.max(0, ...all.map((s) => s.order)) + 1, active: true });
  pages();
  return ok();
}

export async function updateStatus(input: { id: number; label?: string; color?: string; active?: boolean }): Promise<ActionResult> {
  const parsed = z.object({ id, label: label.optional(), color: color.optional(), active: z.boolean().optional() }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id: statusId, ...patch } = parsed.data;
  if (patch.label && (await labelTaken(patch.label, statusId))) return fail("A status with that name already exists");
  if (!(await patchStatus(statusId, patch))) return fail("Status not found");
  pages();
  return ok();
}

/** Swaps this status with its neighbour in the display order. */
export async function moveStatus(input: { id: number; direction: "up" | "down" }): Promise<ActionResult> {
  const parsed = z.object({ id, direction: z.enum(["up", "down"]) }).safeParse(input);
  if (!parsed.success) return fail("Invalid request");
  const list = await listStatuses();
  const index = list.findIndex((s) => s.id === parsed.data.id);
  const other = list[index + (parsed.data.direction === "up" ? -1 : 1)];
  if (index < 0) return fail("Status not found");
  if (!other) return ok();
  const mine = list[index];
  // Orders can tie after hand edits, so renumber the two rather than swapping values.
  const [a, b] = parsed.data.direction === "up" ? [mine, other] : [other, mine];
  await patchStatus(a.id, { order: Math.min(mine.order, other.order) });
  await patchStatus(b.id, { order: Math.min(mine.order, other.order) + 1 });
  pages();
  return ok();
}

/** Deleting a status that any applicant (archived or not) uses is blocked; hide it instead. */
export async function deleteStatus(statusId: number): Promise<ActionResult> {
  if (!id.safeParse(statusId).success) return fail("Invalid request");
  const inUse = (await listApplicants()).filter((a) => a.statusId === statusId).length;
  if (inUse > 0) return fail(`${inUse} applicant${inUse === 1 ? " uses" : "s use"} this status. Hide it instead.`);
  if (!(await removeStatus(statusId))) return fail("Status not found");
  pages();
  return ok();
}

/** Assigns an active status to an applicant, or clears it with null. */
export async function setApplicantStatus(input: { applicantId: number; statusId: number | null }): Promise<ActionResult> {
  const parsed = z.object({ applicantId: id, statusId: id.nullable() }).safeParse(input);
  if (!parsed.success) return fail("Invalid request");
  const applicant = await findApplicant(parsed.data.applicantId);
  if (!applicant) return fail("Applicant not found");
  if (applicant.statusId === parsed.data.statusId) return ok();

  const all = await listStatuses();
  const next = parsed.data.statusId === null ? null : all.find((s) => s.id === parsed.data.statusId);
  if (next === undefined || (next && !next.active)) return fail("That status is not available");
  const prev = all.find((s) => s.id === applicant.statusId) ?? null;

  await patchApplicant(applicant.id, { statusId: next?.id ?? null });
  await writeActivity({
    applicantId: applicant.id,
    type: "STATUS_CHANGED",
    // Labels are snapshots so the timeline still reads right after a rename or delete.
    detail: { from: prev?.label ?? null, to: next?.label ?? null, fromStatusId: prev?.id ?? null, toStatusId: next?.id ?? null },
    actor: "Owner",
  });
  refresh("/applicants", `/candidates/${applicant.id}`);
  return ok();
}
