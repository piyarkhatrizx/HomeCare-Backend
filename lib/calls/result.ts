import { writeActivity } from "@/lib/activity";
import { findCallLogByConversation, patchCallLog } from "@/lib/data";
import type { CallResult } from "./map-event";

export const CHECK_NOTE = "Check this call: the outcome could not be determined for certain.";

/**
 * Stores the result of a robot call. Matched by ElevenLabs conversation id, never by an id in the request.
 * Idempotent: a call that already has a result is left alone, so a retried webhook cannot double-log.
 */
export async function recordCallResult(result: CallResult): Promise<"recorded" | "unknown" | "duplicate"> {
  const log = await findCallLogByConversation(result.conversationId);
  if (!log) return "unknown";
  if (log.disposition) return "duplicate";

  const endedAt = new Date();
  await patchCallLog(log.id, {
    disposition: result.disposition,
    durationSeconds: result.durationSeconds,
    summary: result.summary,
    notes: result.flagged ? CHECK_NOTE : log.notes,
    endedAt,
  });
  await writeActivity({
    applicantId: log.applicantId,
    type: "CALL_LOGGED",
    detail: { disposition: result.disposition, source: "AUTO", durationSeconds: result.durationSeconds, flagged: result.flagged },
    createdAt: endedAt,
  });
  return "recorded";
}
