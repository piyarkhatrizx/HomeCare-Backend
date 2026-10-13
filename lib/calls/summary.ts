import type { CallLog } from "@/lib/data";
import { IN_PROGRESS_MS } from "./eligibility";

export type CallState = "in_progress" | "done";

/** The most recent robot call for an applicant, as the page shows it. */
export function latestCall(calls: CallLog[], now = new Date()) {
  const latest = [...calls].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime() || b.id - a.id)[0];
  if (!latest) return null;
  const state: CallState = latest.disposition || now.getTime() - latest.startedAt.getTime() >= IN_PROGRESS_MS ? "done" : "in_progress";
  return {
    state,
    disposition: latest.disposition,
    durationSeconds: latest.durationSeconds,
    summary: latest.summary,
    check: (latest.notes ?? "").startsWith("Check this call"),
    startedAt: latest.startedAt,
  };
}
