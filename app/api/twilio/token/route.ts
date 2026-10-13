import { NextResponse } from "next/server";
import { makeAccessToken, voiceReadiness } from "@/lib/twilio-voice";

/** Gives the browser a one-hour token for placing calls. In test mode there is nothing to give. */
export async function GET() {
  const readiness = voiceReadiness();
  if (readiness.mock) return NextResponse.json({ mock: true });
  if (!readiness.ready) return NextResponse.json({ error: "Calling is not configured", problems: readiness.problems }, { status: 503 });
  try {
    return NextResponse.json({ mock: false, token: await makeAccessToken() });
  } catch (error) {
    console.error("twilio token failed", error);
    return NextResponse.json({ error: "Could not create a calling token" }, { status: 500 });
  }
}
