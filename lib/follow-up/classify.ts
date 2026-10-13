import type { ReplyType } from "@/lib/domain";

/** Words carriers and Twilio handle themselves. They are never an answer to the question. */
const RESERVED = new Set(["stop", "stopall", "unsubscribe", "cancel", "end", "quit", "start", "unstop", "yesstart", "help", "info"]);

/** Turns an inbound text into an answer. Returns null when the text is not an answer (empty or a carrier keyword). */
export function classifyTextReply(body: string): { type: ReplyType; text: string | null } | null {
  const trimmed = body.trim();
  const word = trimmed.toLowerCase().replace(/[^a-z]/g, "");
  if (!word || RESERVED.has(word)) return null;
  if (word === "yes" || word === "y") return { type: "YES", text: null };
  if (word === "no" || word === "n") return { type: "NO", text: null };
  return { type: "OTHER", text: trimmed.slice(0, 500) };
}
