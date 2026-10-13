/** Pure constants shared by server and client code. No store access here. */
export const DECISIONS = ["PENDING", "APPROVED", "DECLINED"] as const;
export type Decision = (typeof DECISIONS)[number];

export const SOURCES = ["APPLY_FORM", "INDEED", "LINKEDIN", "REFERRAL", "MANUAL"] as const;
export type Source = (typeof SOURCES)[number];

export const sourceLabel: Record<Source, string> = {
  APPLY_FORM: "Apply page",
  INDEED: "Indeed",
  LINKEDIN: "LinkedIn",
  REFERRAL: "Referral",
  MANUAL: "Manual",
};

export const FOLLOW_UP_CHANNELS = ["OFF", "PAGE", "TEXT", "EMAIL"] as const;
export type FollowUpChannel = (typeof FOLLOW_UP_CHANNELS)[number];

export const REPLY_TYPES = ["YES", "NO", "OTHER"] as const;
export type ReplyType = (typeof REPLY_TYPES)[number];

export const REPLY_CHANNELS = ["PAGE", "TEXT", "EMAIL", "MANUAL"] as const;
export type ReplyChannel = (typeof REPLY_CHANNELS)[number];

export const CALL_DIRECTIONS = ["OUTBOUND", "INBOUND"] as const;
export const CALL_SOURCES = ["MANUAL", "AUTO"] as const;
export const CALL_OUTCOMES = ["CONNECTED", "VOICEMAIL", "NO_ANSWER", "WRONG_NUMBER", "CALLBACK_REQUESTED"] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

export const ACTIVITY_TYPES = [
  "APPLICATION_CREATED",
  "REAPPLIED",
  "DECISION_CHANGED",
  "STATUS_CHANGED",
  "NOTE_ADDED",
  "CALL_LOGGED",
  "EMAIL_OPENED",
  "FOLLOW_UP_SENT",
  "FOLLOW_UP_FAILED",
  "REPLY_RECORDED",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Narrow an untrusted string to one of a const list, or null. */
export function oneOf<T extends readonly string[]>(list: T, value: string | null | undefined): T[number] | null {
  return list.includes(value as string) ? (value as T[number]) : null;
}
