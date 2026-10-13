import { recordCallResult } from "./result";
import type { CallResult } from "./map-event";

/** Different mock outcomes so every state can be seen in test mode. Chosen from the conversation id, not random. */
export function mockOutcome(conversationId: string): CallResult {
  const pick = [...conversationId].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 5;
  if (pick === 3) return { conversationId, disposition: "NO_ANSWER", durationSeconds: 0, summary: "Test mode: nobody answered.", flagged: false };
  if (pick === 4) return { conversationId, disposition: "VOICEMAIL", durationSeconds: 31, summary: "Test mode: reached voicemail.", flagged: false };
  return {
    conversationId, disposition: "CONNECTED", durationSeconds: 95,
    summary: "Test mode: the applicant answered the agent's questions and is interested.", flagged: false,
  };
}

/** Test mode: pretends ElevenLabs reported a result a few seconds after the call started. */
export function scheduleMockResult(conversationId: string, delayMs = 4000) {
  const timer = setTimeout(() => {
    recordCallResult(mockOutcome(conversationId)).catch((error) => console.error("mock call result failed", error));
  }, delayMs);
  timer.unref?.();
}
