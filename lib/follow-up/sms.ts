import { normalizePhone } from "@/lib/normalize";

export class SendError extends Error {}

/** Twilio error 21610: the number replied STOP. We never text it again. */
const OPTED_OUT = "21610";

export async function sendSms(input: { to: string; body: string }): Promise<{ mock: boolean }> {
  const digits = normalizePhone(input.to);
  if (!digits) throw new SendError("No valid phone number");
  const to = `+1${digits}`;

  if (process.env.SMS_MODE !== "live") {
    console.log(`[mock sms] to ${to}: ${input.body}`);
    return { mock: true };
  }

  const { default: twilio } = await import("twilio");
  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  try {
    await client.messages.create({ from: process.env.TWILIO_SMS_FROM, to, body: input.body });
  } catch (error) {
    const e = error as { code?: number | string; message?: string };
    if (String(e.code) === OPTED_OUT) throw new SendError("They replied STOP, so no text was sent");
    throw new SendError(e.message ?? "Twilio could not send the text");
  }
  return { mock: false };
}
