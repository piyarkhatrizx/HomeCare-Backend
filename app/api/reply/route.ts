import { NextResponse } from "next/server";
import { z } from "zod";
import { findApplicantByToken } from "@/lib/data";
import { recordReply } from "@/lib/follow-up/reply";

const body = z.object({ token: z.string().min(1).max(100), type: z.string(), text: z.string().optional() });

/** POST only: opening a link never records an answer. The token is the credential. */
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  try {
    const applicant = await findApplicantByToken(parsed.data.token);
    if (!applicant) return NextResponse.json({ error: "This link is not valid" }, { status: 404 });
    const result = await recordReply({ applicantId: applicant.id, type: parsed.data.type, text: parsed.data.text, channel: "PAGE" });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("reply failed", error);
    return NextResponse.json({ error: "Unable to save your answer" }, { status: 500 });
  }
}
