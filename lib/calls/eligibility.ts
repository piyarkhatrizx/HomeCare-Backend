import type { Applicant, CallLog } from "@/lib/data";
import { toE164 } from "@/lib/phone";

export const MAX_QUEUE = 20;
export const RECENT_CALL_MS = 24 * 60 * 60 * 1000;
/** A call with no result after this long is treated as finished/abandoned, not "in progress". */
export const IN_PROGRESS_MS = 30 * 60 * 1000;

export type Eligibility =
  | { ok: true; phone: string; recentCall: boolean }
  | { ok: false; reason: string };

/**
 * Who may be called by the robot. Only applicants who answered Yes to the follow-up, with a dialable
 * number, never someone marked wrong number, never someone mid-call. A call in the last 24 hours is allowed
 * only when the owner confirms it (recentCall = true).
 */
export function checkEligibility(applicant: Applicant, calls: CallLog[], now = new Date()): Eligibility {
  if (applicant.archivedAt) return { ok: false, reason: "Archived" };
  if (applicant.replyType !== "YES") return { ok: false, reason: "Has not replied Yes" };
  const phone = toE164(applicant.phone);
  if (!phone) return { ok: false, reason: "No dialable phone number" };

  const mine = calls.filter((c) => c.applicantId === applicant.id);
  if (mine.some((c) => c.disposition === "WRONG_NUMBER")) return { ok: false, reason: "Marked wrong number" };
  if (mine.some((c) => c.disposition === null && c.source === "AUTO" && now.getTime() - c.startedAt.getTime() < IN_PROGRESS_MS)) {
    return { ok: false, reason: "A call is already in progress" };
  }
  const recentCall = mine.some((c) => now.getTime() - c.startedAt.getTime() < RECENT_CALL_MS);
  return { ok: true, phone, recentCall };
}
