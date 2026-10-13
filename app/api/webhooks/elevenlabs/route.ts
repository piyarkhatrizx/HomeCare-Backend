import { NextResponse } from "next/server";
import { verifySignature } from "@/lib/calls/signature";
import { mapElevenLabsEvent } from "@/lib/calls/map-event";
import { recordCallResult } from "@/lib/calls/result";
import { refresh } from "@/lib/revalidate";

/**
 * ElevenLabs post-call webhook. The body is signed (ElevenLabs-Signature) so only ElevenLabs can write
 * results. Answers 200 quickly for anything we understand or deliberately ignore, because ElevenLabs
 * disables a webhook that keeps failing.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get("elevenlabs-signature"), process.env.ELEVENLABS_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let event: unknown;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const result = mapElevenLabsEvent(event);
    if (result) {
      const outcome = await recordCallResult(result);
      if (outcome === "recorded") refresh("/applicants", "/calling");
    }
  } catch (error) {
    console.error("elevenlabs webhook failed", error);
    return NextResponse.json({ error: "Could not record the call" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
