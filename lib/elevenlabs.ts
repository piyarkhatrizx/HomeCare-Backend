/**
 * The one place that talks to ElevenLabs (outbound call API:
 * https://elevenlabs.io/docs/api-reference/twilio/outbound-call). ELEVENLABS_MODE=mock (the default)
 * never leaves the machine. Live mode needs the keys listed by `callingReadiness`.
 */
export class ElevenLabsError extends Error {}

type Env = Record<string, string | undefined>;

export function callingReadiness(env: Env = process.env) {
  const live = env.ELEVENLABS_MODE === "live";
  const problems = live
    ? ["ELEVENLABS_API_KEY", "ELEVENLABS_AGENT_ID", "ELEVENLABS_AGENT_PHONE_NUMBER_ID", "ELEVENLABS_WEBHOOK_SECRET"].filter((key) => !env[key]).map((key) => `${key} is not set`)
    : [];
  return { mock: !live, problems, ready: problems.length === 0 };
}

export type StartCallInput = { toE164: string; fullName: string; firstName: string; applicantId: number };

/** Starts one outbound call and returns ElevenLabs' conversation id. Throws ElevenLabsError with a readable message. */
export async function startCall(input: StartCallInput, env: Env = process.env): Promise<{ conversationId: string; mock: boolean }> {
  const readiness = callingReadiness(env);
  if (readiness.mock) return { conversationId: `mock_conv_${crypto.randomUUID()}`, mock: true };
  if (!readiness.ready) throw new ElevenLabsError(readiness.problems[0]);

  let response: Response;
  try {
    response = await fetch("https://api.elevenlabs.io/v1/convai/twilio/outbound-call", {
      method: "POST",
      headers: { "xi-api-key": env.ELEVENLABS_API_KEY!, "content-type": "application/json" },
      body: JSON.stringify({
        agent_id: env.ELEVENLABS_AGENT_ID,
        agent_phone_number_id: env.ELEVENLABS_AGENT_PHONE_NUMBER_ID,
        to_number: input.toE164,
        conversation_initiation_client_data: {
          dynamic_variables: { caller_name: input.fullName, first_name: input.firstName, applicant_id: String(input.applicantId) },
        },
      }),
    });
  } catch {
    throw new ElevenLabsError("Could not reach ElevenLabs");
  }

  const payload = (await response.json().catch(() => null)) as { success?: boolean; message?: string; conversation_id?: string | null; detail?: unknown } | null;
  if (!response.ok || !payload?.success) {
    const detail = typeof payload?.detail === "string" ? payload.detail : null;
    throw new ElevenLabsError(payload?.message ?? detail ?? `ElevenLabs call failed (${response.status})`);
  }
  if (!payload.conversation_id) throw new ElevenLabsError("ElevenLabs did not return a conversation id");
  return { conversationId: payload.conversation_id, mock: false };
}
