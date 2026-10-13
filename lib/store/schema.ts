/** Column lists per table. The CSV headers and the future Supabase tables both follow these names. */
export const SCHEMA = {
  applicants: [
    "id", "first_name", "last_name", "email", "phone", "message", "source", "decision", "status_id",
    "job_id", "consent_text", "consent_at", "applied_at", "updated_at", "archived_at", "elevenlabs_call_id",
    "follow_up_token", "follow_up_channel", "follow_up_question", "follow_up_sent_at", "follow_up_error",
    "reply_type", "reply_text", "reply_channel", "replied_at",
  ],
  jobs: ["id", "title", "location", "description", "status", "follow_up_channel", "follow_up_question"],
  statuses: ["id", "label", "color", "sort_order", "active"],
  notes: ["id", "applicant_id", "body", "pinned", "created_at"],
  call_logs: [
    "id", "applicant_id", "direction", "source", "disposition", "duration_seconds", "phone_number",
    "notes", "summary", "conversation_id", "started_at", "ended_at",
  ],
  activity: ["id", "applicant_id", "type", "detail_json", "actor", "created_at"],
} as const;

export type Table = keyof typeof SCHEMA;
export const TABLES = Object.keys(SCHEMA) as Table[];
