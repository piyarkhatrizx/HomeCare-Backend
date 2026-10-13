import { NextResponse } from "next/server";
import { listApplicants } from "@/lib/data";
import { classifyTextReply } from "@/lib/follow-up/classify";
import { recordReply } from "@/lib/follow-up/reply";
import { normalizePhone } from "@/lib/normalize";
import { parseTwilioRequest } from "@/lib/twilio-request";

// Twilio retries anything that is not a 2xx, so every handled case answers with empty TwiML.
const empty = () => new NextResponse("<Response/>", { status: 200, headers: { "content-type": "text/xml" } });

/** Inbound text replies. Twilio posts form data and signs it; an unsigned or wrongly signed request is refused. */
export async function POST(request: Request) {
  const parsed = await parseTwilioRequest(request);
  if (!parsed.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const params = parsed.params;

  try {
    const phone = normalizePhone(params.From);
    const answer = classifyTextReply(params.Body ?? "");
    if (!phone || !answer) return empty();

    // Only people we have actually asked. Several matches (should not happen) go to the most recently asked.
    const asked = (await listApplicants())
      .filter((a) => a.followUpSentAt && normalizePhone(a.phone) === phone)
      .sort((a, b) => b.followUpSentAt!.getTime() - a.followUpSentAt!.getTime());
    if (asked[0]) await recordReply({ applicantId: asked[0].id, type: answer.type, text: answer.text ?? undefined, channel: "TEXT" });
  } catch (error) {
    console.error("inbound sms failed", error);
  }
  return empty();
}
