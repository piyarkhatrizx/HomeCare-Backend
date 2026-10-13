import { NextResponse } from "next/server";
import { z } from "zod";
import { checkEligibility, MAX_QUEUE } from "@/lib/calls/eligibility";
import { findApplicant, insertCallLog, listCallLogs, patchApplicant } from "@/lib/data";
import { callingReadiness, ElevenLabsError, startCall } from "@/lib/elevenlabs";
import { scheduleMockResult } from "@/lib/calls/mock";

const id = z.number().int().positive();
const body = z.object({
  applicantIds: z.array(id).min(1).max(MAX_QUEUE, `Queue at most ${MAX_QUEUE} applicants at a time`),
  /** Ids the owner agreed to call again although they were called in the last 24 hours. */
  confirmRecentIds: z.array(id).optional(),
});

type Result = { applicantId: number; ok: true; conversationId: string } | { applicantId: number; ok: false; error: string; needsConfirm?: boolean };

/**
 * Starts the robot calls for the applicants the owner selected, one at a time, in order.
 * Everything is re-checked here (never trust the page): only applicants who replied Yes are dialed.
 * Called only when the owner presses Start queue; nothing in the app calls it on a schedule.
 */
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });

  const readiness = callingReadiness();
  if (!readiness.ready) return NextResponse.json({ error: "Calling is not configured", problems: readiness.problems }, { status: 503 });

  const ids = [...new Set(parsed.data.applicantIds)];
  const confirmed = new Set(parsed.data.confirmRecentIds ?? []);
  const results: Result[] = [];

  for (const applicantId of ids) {
    const applicant = await findApplicant(applicantId);
    if (!applicant) {
      results.push({ applicantId, ok: false, error: "Applicant not found" });
      continue;
    }
    const check = checkEligibility(applicant, await listCallLogs(applicantId));
    if (!check.ok) {
      results.push({ applicantId, ok: false, error: check.reason });
      continue;
    }
    if (check.recentCall && !confirmed.has(applicantId)) {
      results.push({ applicantId, ok: false, error: "Called in the last 24 hours. Confirm to call again.", needsConfirm: true });
      continue;
    }

    try {
      const started = new Date();
      const name = `${applicant.firstName} ${applicant.lastName}`.trim() || "there";
      const { conversationId, mock } = await startCall({ toE164: check.phone, fullName: name, firstName: applicant.firstName || "there", applicantId });
      await insertCallLog({
        applicantId, direction: "OUTBOUND", source: "AUTO", disposition: null, durationSeconds: null, phoneNumber: check.phone,
        notes: null, summary: null, conversationId, startedAt: started, endedAt: null,
      });
      await patchApplicant(applicantId, { elevenlabsCallId: conversationId });
      if (mock) scheduleMockResult(conversationId);
      results.push({ applicantId, ok: true, conversationId });
    } catch (error) {
      results.push({ applicantId, ok: false, error: error instanceof ElevenLabsError ? error.message : "Call failed" });
    }
  }

  return NextResponse.json({ results });
}
