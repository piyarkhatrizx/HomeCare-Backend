import { NextResponse } from "next/server";
import { findApplicant, findCallLog, patchCallLog } from "@/lib/data";
import { toE164 } from "@/lib/phone";
import { parseTwilioRequest } from "@/lib/twilio-request";
import { dialTwiml, sayAndHangUp } from "@/lib/twilio-voice";

const twiml = (body: string) => new NextResponse(body, { status: 200, headers: { "content-type": "text/xml" } });
const id = (value: string | undefined) => (value && /^[1-9]\d*$/.test(value) ? Number(value) : null);

/**
 * Twilio asks this what to do when the browser starts a call. The number dialed ALWAYS comes from the
 * stored applicant, never from the browser, so a tampered browser cannot make us dial anything else.
 */
export async function POST(request: Request) {
  const parsed = await parseTwilioRequest(request);
  if (!parsed.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const applicantId = id(parsed.params.applicantId);
  const callLogId = id(parsed.params.callLogId);
  const [applicant, log] = [applicantId ? await findApplicant(applicantId) : null, callLogId ? await findCallLog(callLogId) : null];
  const to = toE164(applicant?.phone);
  const callerId = process.env.TWILIO_CALLER_ID;

  // The call log must be one we created for this applicant that has not been used yet.
  if (!applicant || !log || log.applicantId !== applicant.id || log.source !== "MANUAL" || log.conversationId || !to || !callerId) {
    return twiml(sayAndHangUp("Sorry, this call could not be placed."));
  }

  await patchCallLog(log.id, { conversationId: parsed.params.CallSid ?? null });
  const base = (process.env.APP_BASE_URL ?? new URL(request.url).origin).replace(/\/+$/, "");
  return twiml(dialTwiml({ to, callerId, actionUrl: `${base}/api/twilio/status?callLogId=${log.id}` }));
}
