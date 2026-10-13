import { NextResponse } from "next/server";
import { findCallLog, patchCallLog } from "@/lib/data";
import { parseTwilioRequest } from "@/lib/twilio-request";
import { emptyTwiml } from "@/lib/twilio-voice";

const twiml = () => new NextResponse(emptyTwiml(), { status: 200, headers: { "content-type": "text/xml" } });

/** Twilio calls this when the dialed leg ends. It records the real duration, so the browser cannot misreport it. */
export async function POST(request: Request) {
  const parsed = await parseTwilioRequest(request);
  if (!parsed.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const raw = parsed.query.get("callLogId");
    const log = raw && /^[1-9]\d*$/.test(raw) ? await findCallLog(Number(raw)) : null;
    // Only for the call that this log was created for, and only the first report.
    if (log && log.source === "MANUAL" && log.conversationId === parsed.params.CallSid && log.durationSeconds === null) {
      const status = parsed.params.DialCallStatus ?? "";
      const seconds = Number(parsed.params.DialCallDuration);
      await patchCallLog(log.id, {
        durationSeconds: Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds) : 0,
        endedAt: new Date(),
        ...(status && status !== "completed" ? { summary: `Did not connect (${status}).` } : {}),
      });
    }
  } catch (error) {
    console.error("twilio status failed", error);
  }
  return twiml();
}
