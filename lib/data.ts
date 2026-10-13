import { store, type Row } from "@/lib/store";
import {
  ACTIVITY_TYPES,
  CALL_DIRECTIONS,
  CALL_OUTCOMES,
  CALL_SOURCES,
  DECISIONS,
  FOLLOW_UP_CHANNELS,
  REPLY_CHANNELS,
  REPLY_TYPES,
  SOURCES,
  oneOf,
  type ActivityType,
  type CallOutcome,
  type Decision,
  type FollowUpChannel,
  type ReplyChannel,
  type ReplyType,
  type Source,
} from "@/lib/domain";

/**
 * Typed accessors over the store. The store moves strings; this file owns the encoding:
 * "" is the only null, booleans are "true"/"false"/"", timestamps are ISO UTC.
 * Pages and routes import from here, never from the store.
 */

// ---- cell helpers ---------------------------------------------------------

const text = (value: string | undefined) => (value ? value : null);
const int = (value: string | undefined) => (value ? Number(value) : null);
const date = (value: string | undefined) => (value ? new Date(value) : null);
const cell = (value: string | number | boolean | Date | null | undefined) =>
  value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);

// ---- types ----------------------------------------------------------------

export type Applicant = {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  source: Source;
  decision: Decision;
  statusId: number | null;
  jobId: number | null;
  consentText: string | null;
  consentAt: Date | null;
  appliedAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
  /** ElevenLabs conversation id of the most recent robot call. */
  elevenlabsCallId: string | null;
  /** Unguessable id in the reply link. Never shown in lists. */
  followUpToken: string | null;
  /** Channel the follow-up went out on, and the question as it was worded then. */
  followUpChannel: FollowUpChannel | null;
  followUpQuestion: string | null;
  followUpSentAt: Date | null;
  followUpError: string | null;
  replyType: ReplyType | null;
  replyText: string | null;
  replyChannel: ReplyChannel | null;
  repliedAt: Date | null;
};

export type Job = {
  id: number;
  title: string;
  location: string | null;
  description: string | null;
  status: string;
  followUpChannel: FollowUpChannel;
  followUpQuestion: string | null;
};
export type Status = { id: number; label: string; color: string; order: number; active: boolean };
export type Note = { id: number; applicantId: number; body: string; pinned: boolean; createdAt: Date };

export type CallLog = {
  id: number;
  applicantId: number;
  direction: (typeof CALL_DIRECTIONS)[number];
  source: (typeof CALL_SOURCES)[number];
  disposition: CallOutcome | null;
  durationSeconds: number | null;
  phoneNumber: string | null;
  notes: string | null;
  summary: string | null;
  conversationId: string | null;
  startedAt: Date;
  endedAt: Date | null;
};

export type ActivityRecord = {
  id: number;
  applicantId: number;
  type: ActivityType | string;
  detail: Record<string, unknown>;
  /** null means the system wrote it. */
  actor: string | null;
  createdAt: Date;
};

// ---- row mapping ----------------------------------------------------------

function bad(table: string, row: Row, column: string): never {
  throw new Error(`${table} row ${row.id}: bad or missing "${column}"`);
}

function toApplicant(row: Row): Applicant {
  const appliedAt = date(row.applied_at) ?? bad("applicants", row, "applied_at");
  return {
    id: Number(row.id),
    firstName: row.first_name ?? "",
    lastName: row.last_name ?? "",
    email: text(row.email),
    phone: text(row.phone),
    message: text(row.message),
    source: oneOf(SOURCES, row.source) ?? "APPLY_FORM",
    decision: oneOf(DECISIONS, row.decision) ?? "PENDING",
    statusId: int(row.status_id),
    jobId: int(row.job_id),
    consentText: text(row.consent_text),
    consentAt: date(row.consent_at),
    appliedAt,
    updatedAt: date(row.updated_at) ?? appliedAt,
    archivedAt: date(row.archived_at),
    elevenlabsCallId: text(row.elevenlabs_call_id),
    followUpToken: text(row.follow_up_token),
    followUpChannel: oneOf(FOLLOW_UP_CHANNELS, row.follow_up_channel),
    followUpQuestion: text(row.follow_up_question),
    followUpSentAt: date(row.follow_up_sent_at),
    followUpError: text(row.follow_up_error),
    replyType: oneOf(REPLY_TYPES, row.reply_type),
    replyText: text(row.reply_text),
    replyChannel: oneOf(REPLY_CHANNELS, row.reply_channel),
    repliedAt: date(row.replied_at),
  };
}

const toJob = (row: Row): Job => ({
  id: Number(row.id),
  title: row.title || bad("jobs", row, "title"),
  location: text(row.location),
  description: text(row.description),
  status: row.status || "OPEN",
  followUpChannel: oneOf(FOLLOW_UP_CHANNELS, row.follow_up_channel) ?? "OFF",
  followUpQuestion: text(row.follow_up_question),
});

const toStatus = (row: Row): Status => ({
  id: Number(row.id),
  label: row.label || bad("statuses", row, "label"),
  color: row.color || bad("statuses", row, "color"),
  order: Number(row.sort_order || 0),
  active: row.active !== "false",
});

const toNote = (row: Row): Note => ({
  id: Number(row.id),
  applicantId: Number(row.applicant_id),
  body: row.body ?? "",
  pinned: row.pinned === "true",
  createdAt: date(row.created_at) ?? bad("notes", row, "created_at"),
});

const toCallLog = (row: Row): CallLog => ({
  id: Number(row.id),
  applicantId: Number(row.applicant_id),
  direction: oneOf(CALL_DIRECTIONS, row.direction) ?? "OUTBOUND",
  source: oneOf(CALL_SOURCES, row.source) ?? "MANUAL",
  disposition: oneOf(CALL_OUTCOMES, row.disposition),
  durationSeconds: int(row.duration_seconds),
  phoneNumber: text(row.phone_number),
  notes: text(row.notes),
  summary: text(row.summary),
  conversationId: text(row.conversation_id),
  startedAt: date(row.started_at) ?? bad("call_logs", row, "started_at"),
  endedAt: date(row.ended_at),
});

function toActivity(row: Row): ActivityRecord {
  let detail: Record<string, unknown> = {};
  try {
    detail = row.detail_json ? JSON.parse(row.detail_json) : {};
  } catch {
    // A hand-edited row must not take the timeline down.
  }
  return {
    id: Number(row.id),
    applicantId: Number(row.applicant_id),
    type: row.type,
    detail,
    actor: text(row.actor),
    createdAt: date(row.created_at) ?? bad("activity", row, "created_at"),
  };
}

// ---- applicants -----------------------------------------------------------

export async function listApplicants() {
  return (await store.selectAll("applicants")).map(toApplicant);
}

export async function findApplicant(id: number) {
  const row = await store.selectOne("applicants", { id: String(id) });
  return row ? toApplicant(row) : null;
}

export type NewApplicant = Pick<
  Applicant,
  "firstName" | "lastName" | "email" | "phone" | "message" | "source" | "jobId" | "consentText" | "consentAt" | "appliedAt"
> &
  Partial<Pick<Applicant, "decision" | "statusId" | "followUpToken">>;

export async function insertApplicant(input: NewApplicant) {
  const row = await store.insert("applicants", {
    first_name: input.firstName,
    last_name: input.lastName,
    email: cell(input.email),
    phone: cell(input.phone),
    message: cell(input.message),
    source: input.source,
    decision: input.decision ?? "PENDING",
    status_id: cell(input.statusId),
    job_id: cell(input.jobId),
    consent_text: cell(input.consentText),
    consent_at: cell(input.consentAt),
    applied_at: cell(input.appliedAt),
    updated_at: cell(input.appliedAt),
    follow_up_token: cell(input.followUpToken),
  });
  return toApplicant(row);
}

export type ApplicantPatch = Partial<Omit<Applicant, "id">>;

const APPLICANT_COLUMNS: Record<keyof ApplicantPatch, string> = {
  firstName: "first_name",
  lastName: "last_name",
  email: "email",
  phone: "phone",
  message: "message",
  source: "source",
  decision: "decision",
  statusId: "status_id",
  jobId: "job_id",
  consentText: "consent_text",
  consentAt: "consent_at",
  appliedAt: "applied_at",
  updatedAt: "updated_at",
  archivedAt: "archived_at",
  elevenlabsCallId: "elevenlabs_call_id",
  followUpToken: "follow_up_token",
  followUpChannel: "follow_up_channel",
  followUpQuestion: "follow_up_question",
  followUpSentAt: "follow_up_sent_at",
  followUpError: "follow_up_error",
  replyType: "reply_type",
  replyText: "reply_text",
  replyChannel: "reply_channel",
  repliedAt: "replied_at",
};

export async function patchApplicant(id: number, patch: ApplicantPatch) {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(patch) as [keyof ApplicantPatch, unknown][]) {
    if (value === undefined) continue;
    values[APPLICANT_COLUMNS[key]] = cell(value as string | null);
  }
  const row = await store.update("applicants", id, { updated_at: cell(new Date()), ...values });
  return row ? toApplicant(row) : null;
}

// ---- job (one row) --------------------------------------------------------

export async function getJob() {
  const rows = await store.selectAll("jobs");
  return rows[0] ? toJob(rows[0]) : null;
}

export async function insertJob(input: Omit<Job, "id">) {
  return toJob(
    await store.insert("jobs", {
      title: input.title,
      location: cell(input.location),
      description: cell(input.description),
      status: input.status,
      follow_up_channel: input.followUpChannel,
      follow_up_question: cell(input.followUpQuestion),
    }),
  );
}

export async function patchJob(id: number, patch: Partial<Omit<Job, "id">>) {
  const columns = { followUpChannel: "follow_up_channel", followUpQuestion: "follow_up_question" } as Record<string, string>;
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) values[columns[key] ?? key] = cell(value as string | null);
  }
  const row = await store.update("jobs", id, values);
  return row ? toJob(row) : null;
}

// ---- statuses -------------------------------------------------------------

export async function listStatuses() {
  return (await store.selectAll("statuses")).map(toStatus).sort((a, b) => a.order - b.order || a.id - b.id);
}

export async function insertStatus(input: Omit<Status, "id">) {
  return toStatus(
    await store.insert("statuses", {
      label: input.label,
      color: input.color,
      sort_order: String(input.order),
      active: String(input.active),
    }),
  );
}

export async function patchStatus(id: number, patch: Partial<Omit<Status, "id">>) {
  const values: Record<string, string> = {};
  if (patch.label !== undefined) values.label = patch.label;
  if (patch.color !== undefined) values.color = patch.color;
  if (patch.order !== undefined) values.sort_order = String(patch.order);
  if (patch.active !== undefined) values.active = String(patch.active);
  const row = await store.update("statuses", id, values);
  return row ? toStatus(row) : null;
}

export async function removeStatus(id: number) {
  return store.remove("statuses", id);
}

// ---- notes ----------------------------------------------------------------

export async function listNotes(applicantId?: number) {
  const rows = await store.selectAll("notes", applicantId === undefined ? undefined : { applicant_id: String(applicantId) });
  return rows.map(toNote);
}

export async function insertNote(input: Omit<Note, "id">) {
  return toNote(
    await store.insert("notes", {
      applicant_id: String(input.applicantId),
      body: input.body,
      pinned: String(input.pinned),
      created_at: cell(input.createdAt),
    }),
  );
}

export async function patchNote(id: number, patch: Partial<Pick<Note, "body" | "pinned">>) {
  const values: Record<string, string> = {};
  if (patch.body !== undefined) values.body = patch.body;
  if (patch.pinned !== undefined) values.pinned = String(patch.pinned);
  const row = await store.update("notes", id, values);
  return row ? toNote(row) : null;
}

// ---- call logs ------------------------------------------------------------

export async function listCallLogs(applicantId?: number) {
  const rows = await store.selectAll("call_logs", applicantId === undefined ? undefined : { applicant_id: String(applicantId) });
  return rows.map(toCallLog);
}

export async function findCallLogByConversation(conversationId: string) {
  const row = await store.selectOne("call_logs", { conversation_id: conversationId });
  return row ? toCallLog(row) : null;
}

export async function insertCallLog(input: Omit<CallLog, "id">) {
  return toCallLog(
    await store.insert("call_logs", {
      applicant_id: String(input.applicantId),
      direction: input.direction,
      source: input.source,
      disposition: cell(input.disposition),
      duration_seconds: cell(input.durationSeconds),
      phone_number: cell(input.phoneNumber),
      notes: cell(input.notes),
      summary: cell(input.summary),
      conversation_id: cell(input.conversationId),
      started_at: cell(input.startedAt),
      ended_at: cell(input.endedAt),
    }),
  );
}

// ---- activity -------------------------------------------------------------

export async function listActivity(applicantId?: number) {
  const rows = await store.selectAll("activity", applicantId === undefined ? undefined : { applicant_id: String(applicantId) });
  return rows.map(toActivity);
}

export async function insertActivity(input: Omit<ActivityRecord, "id">) {
  return toActivity(
    await store.insert("activity", {
      applicant_id: String(input.applicantId),
      type: input.type,
      detail_json: JSON.stringify(input.detail),
      actor: cell(input.actor),
      created_at: cell(input.createdAt),
    }),
  );
}

export { ACTIVITY_TYPES };

export async function findApplicantByToken(token: string) {
  if (!token) return null;
  const row = await store.selectOne("applicants", { follow_up_token: token });
  return row ? toApplicant(row) : null;
}

export async function patchCallLog(id: number, patch: Partial<Pick<CallLog, "disposition" | "durationSeconds" | "notes" | "summary" | "endedAt" | "conversationId">>) {
  const values: Record<string, string> = {};
  if (patch.disposition !== undefined) values.disposition = cell(patch.disposition);
  if (patch.durationSeconds !== undefined) values.duration_seconds = cell(patch.durationSeconds);
  if (patch.notes !== undefined) values.notes = cell(patch.notes);
  if (patch.summary !== undefined) values.summary = cell(patch.summary);
  if (patch.endedAt !== undefined) values.ended_at = cell(patch.endedAt);
  if (patch.conversationId !== undefined) values.conversation_id = cell(patch.conversationId);
  const row = await store.update("call_logs", id, values);
  return row ? toCallLog(row) : null;
}

export async function findCallLog(id: number) {
  const row = await store.selectOne("call_logs", { id: String(id) });
  return row ? toCallLog(row) : null;
}
