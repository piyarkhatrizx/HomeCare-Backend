"use server";

import { z } from "zod";
import { writeActivity } from "@/lib/activity";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { findApplicant, findCallLog, insertCallLog, patchCallLog } from "@/lib/data";
import { CALL_OUTCOMES } from "@/lib/domain";
import { toE164 } from "@/lib/phone";
import { refresh } from "@/lib/revalidate";
import { voiceReadiness } from "@/lib/twilio-voice";

/** Called when you press Start call: creates the log the voice webhook will attach the Twilio call to. */
export async function beginManualCall(input: { applicantId: number }): Promise<ActionResult<{ callLogId: number; mock: boolean }>> {
  const parsed = z.object({ applicantId: z.number().int().positive() }).safeParse(input);
  if (!parsed.success) return fail("Invalid request");
  const readiness = voiceReadiness();
  if (!readiness.ready) return fail(readiness.problems[0] ?? "Calling is not configured");
  const applicant = await findApplicant(parsed.data.applicantId);
  if (!applicant) return fail("Applicant not found");
  const phone = toE164(applicant.phone);
  if (!phone) return fail("This applicant has no dialable phone number");

  const log = await insertCallLog({
    applicantId: applicant.id, direction: "OUTBOUND", source: "MANUAL", disposition: null, durationSeconds: null,
    phoneNumber: phone, notes: null, summary: null, conversationId: null, startedAt: new Date(), endedAt: null,
  });
  return ok({ callLogId: log.id, mock: readiness.mock });
}

const finish = z.object({
  callLogId: z.number().int().positive(),
  disposition: z.enum(CALL_OUTCOMES, { error: "Pick how the call went" }),
  notes: z.string().trim().max(2000, "Keep notes under 2000 characters").optional(),
  /** Only used in test mode. In live mode the length comes from Twilio. */
  mockDurationSeconds: z.number().int().min(0).max(36000).optional(),
});

/** Saves how the call went. The outcome is required. */
export async function finishManualCall(input: z.input<typeof finish>): Promise<ActionResult> {
  const parsed = finish.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const log = await findCallLog(parsed.data.callLogId);
  if (!log || log.source !== "MANUAL") return fail("Call not found");
  if (log.disposition) return fail("This call was already saved");

  const mock = voiceReadiness().mock;
  const endedAt = new Date();
  await patchCallLog(log.id, {
    disposition: parsed.data.disposition,
    notes: parsed.data.notes || null,
    endedAt: log.endedAt ?? endedAt,
    ...(mock && log.durationSeconds === null && parsed.data.mockDurationSeconds !== undefined ? { durationSeconds: parsed.data.mockDurationSeconds } : {}),
  });
  await writeActivity({
    applicantId: log.applicantId, type: "CALL_LOGGED",
    detail: { disposition: parsed.data.disposition, source: "MANUAL" }, actor: "Owner", createdAt: endedAt,
  });
  refresh(`/candidates/${log.applicantId}`, "/calling");
  return ok();
}
