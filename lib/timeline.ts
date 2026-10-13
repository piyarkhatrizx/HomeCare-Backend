import type { ActivityRecord } from "@/lib/data";
import { sourceLabel, type Source } from "@/lib/domain";

const pretty = (value: unknown) => (typeof value === "string" && value ? value[0] + value.slice(1).toLowerCase().replace(/_/g, " ") : "none");
const src = (value: unknown) => sourceLabel[value as Source] ?? "the apply page";

/** One human sentence per activity row. Unknown types still render, so older or newer rows never break the page. */
export function describeActivity(record: Pick<ActivityRecord, "type" | "detail">): string {
  const d = record.detail;
  switch (record.type) {
    case "APPLICATION_CREATED":
      return `Applied via ${src(d.source)}`;
    case "REAPPLIED":
      return `Applied again via ${src(d.source)}`;
    case "DECISION_CHANGED":
      return `Decision: ${pretty(d.from)} → ${pretty(d.to)}`;
    case "STATUS_CHANGED":
      return `Status: ${typeof d.from === "string" ? d.from : "none"} → ${typeof d.to === "string" ? d.to : "none"}`;
    case "NOTE_ADDED":
      return "Added a note";
    case "CALL_LOGGED":
      return `Call logged: ${pretty(d.disposition)}`;
    case "FOLLOW_UP_SENT":
      return `Follow-up question sent by ${String(d.channel ?? "").toLowerCase()}${d.mock ? " (test mode)" : ""}`;
    case "FOLLOW_UP_FAILED":
      return `Follow-up could not be sent: ${typeof d.error === "string" ? d.error : "unknown error"}`;
    case "REPLY_RECORDED":
      return `Answered ${pretty(d.type)}${typeof d.text === "string" && d.text ? `: "${d.text}"` : ""}${d.channel === "MANUAL" ? " (entered by you)" : ""}`;
    case "EMAIL_OPENED":
      return "Opened an email draft";
    default:
      return pretty(record.type);
  }
}
