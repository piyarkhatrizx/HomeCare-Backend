import { NextResponse } from "next/server";
import { z } from "zod";
import { applicationSchema, parseSource } from "@/lib/application-form";
import { sendFollowUpIfConfigured } from "@/lib/follow-up/send";
import { intakeApplicant, NoJobError } from "@/lib/intake";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = applicationSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    return NextResponse.json({ errors: Object.fromEntries(Object.entries(fieldErrors).map(([k, v]) => [k, v?.[0]])) }, { status: 400 });
  }

  try {
    const { source, ...person } = parsed.data;
    const result = await intakeApplicant({ ...person, source: parseSource(source) });
    // Only brand-new applicants are texted or emailed automatically; a failure is recorded, never fatal.
    if (result.isNew) await sendFollowUpIfConfigured(result.applicantId).catch((e) => console.error("follow-up send failed", e));
    // Same answer for new and repeat applicants, except the on-page question, which only a new applicant gets.
    return NextResponse.json(result.followUp ? { ok: true, followUp: result.followUp } : { ok: true }, { status: 201 });
  } catch (error) {
    console.error("apply failed", error instanceof NoJobError ? "no job configured" : error);
    return NextResponse.json({ error: "Unable to submit application" }, { status: 500 });
  }
}
