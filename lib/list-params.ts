import { DECISIONS, SOURCES, oneOf, type Decision, type Source } from "@/lib/domain";

export const REPLY_FILTERS = ["YES", "NO", "OTHER", "WAITING", "NONE"] as const;
export type ReplyFilter = (typeof REPLY_FILTERS)[number];
import type { Applicant } from "@/lib/data";

type Raw = Record<string, string | string[] | undefined>;

export type ListParams = {
  q: string;
  decision: Decision | null;
  /** "none" means applicants with no status; a number is a status id; null means all. */
  status: "none" | number | null;
  source: Source | null;
  /** WAITING = follow-up sent, no answer yet. NONE = never sent. */
  reply: ReplyFilter | null;
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Narrows untrusted searchParams to known values. Anything unrecognized means "All". */
export function parseListParams(raw: Raw): ListParams {
  const status = first(raw.status);
  return {
    q: (first(raw.q) ?? "").trim().slice(0, 100),
    decision: oneOf(DECISIONS, first(raw.decision)?.toUpperCase()),
    status: status === "none" ? "none" : status && /^[1-9]\d*$/.test(status) ? Number(status) : null,
    source: oneOf(SOURCES, first(raw.source)?.toUpperCase()),
    reply: oneOf(REPLY_FILTERS, first(raw.reply)?.toUpperCase()),
  };
}

const digits = (value: string) => value.replace(/\D/g, "");

function matchesSearch(applicant: Applicant, q: string) {
  if (!q) return true;
  const needle = q.toLowerCase();
  const name = `${applicant.firstName} ${applicant.lastName}`.toLowerCase();
  if (name.includes(needle) || (applicant.email ?? "").toLowerCase().includes(needle)) return true;
  const qDigits = digits(q);
  return qDigits.length >= 3 && digits(applicant.phone ?? "").includes(qDigits);
}

function matchesReply(a: Applicant, filter: ReplyFilter | null) {
  if (!filter) return true;
  if (filter === "WAITING") return a.replyType === null && a.followUpSentAt !== null;
  if (filter === "NONE") return a.replyType === null && a.followUpSentAt === null;
  return a.replyType === filter;
}

/** Filter then sort: Pending first, then newest first. Archived applicants are hidden. */
export function queryApplicants(applicants: Applicant[], params: ListParams): Applicant[] {
  return applicants
    .filter((a) => !a.archivedAt)
    .filter((a) => matchesSearch(a, params.q))
    .filter((a) => (params.decision ? a.decision === params.decision : true))
    .filter((a) => (params.source ? a.source === params.source : true))
    .filter((a) => matchesReply(a, params.reply))
    .filter((a) => (params.status === null ? true : params.status === "none" ? a.statusId === null : a.statusId === params.status))
    .sort((a, b) => Number(b.decision === "PENDING") - Number(a.decision === "PENDING") || b.appliedAt.getTime() - a.appliedAt.getTime());
}
