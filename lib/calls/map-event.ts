import type { CallOutcome } from "@/lib/domain";

export type CallResult = {
  conversationId: string;
  disposition: CallOutcome;
  durationSeconds: number;
  summary: string | null;
  /** True when the outcome is a guess the owner should double-check. */
  flagged: boolean;
};

type Turn = { role?: string; message?: string | null };
type Event = {
  type?: string;
  data?: {
    conversation_id?: string;
    failure_reason?: string;
    transcript?: Turn[];
    analysis?: { transcript_summary?: string; data_collection_results?: Record<string, { value?: unknown; rationale?: string } | null> };
    metadata?: { call_duration_secs?: number; termination_reason?: string };
  };
};

const VOICEMAIL = /voice\s?mail|answering machine|mailbox/i;
/** Shorter than this with nobody speaking means nobody picked up. */
const NO_ANSWER_SECONDS = 15;

/**
 * Turns an ElevenLabs post-call event into one of our call outcomes. Returns null for events we do not use
 * (for example post_call_audio). ElevenLabs does not report voicemail as a failure, so voicemail is inferred
 * from the summary and termination reason; anything uncertain is flagged for the owner to check.
 */
export function mapElevenLabsEvent(event: unknown): CallResult | null {
  const e = event as Event;
  const data = e?.data;
  const conversationId = data?.conversation_id;
  if (!conversationId) return null;

  if (e.type === "call_initiation_failure") {
    const reason = data?.failure_reason ?? "unknown";
    return { conversationId, disposition: "NO_ANSWER", durationSeconds: 0, summary: `Call did not connect (${reason}).`, flagged: reason === "unknown" };
  }
  if (e.type !== "post_call_transcription") return null;

  const duration = Math.max(0, Math.round(data?.metadata?.call_duration_secs ?? 0));
  const spoke = (data?.transcript ?? []).some((turn) => turn.role === "user" && (turn.message ?? "").trim());
  const summaryText = data?.analysis?.transcript_summary?.trim() || null;
  const answers = Object.entries(data?.analysis?.data_collection_results ?? {})
    .filter(([, result]) => result && result.value !== null && result.value !== undefined && result.value !== "")
    .map(([key, result]) => `${key}: ${String(result!.value)}`);
  const summary = [summaryText, ...answers].filter(Boolean).join("\n") || null;

  if (spoke) return { conversationId, disposition: "CONNECTED", durationSeconds: duration, summary, flagged: false };

  const looksLikeVoicemail = VOICEMAIL.test(`${summaryText ?? ""} ${data?.metadata?.termination_reason ?? ""}`);
  if (looksLikeVoicemail) return { conversationId, disposition: "VOICEMAIL", durationSeconds: duration, summary, flagged: false };
  if (duration < NO_ANSWER_SECONDS) return { conversationId, disposition: "NO_ANSWER", durationSeconds: duration, summary, flagged: false };
  return { conversationId, disposition: "VOICEMAIL", durationSeconds: duration, summary, flagged: true };
}
