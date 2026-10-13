import { writeActivity } from "@/lib/activity";
import { CONSENT_TEXT } from "@/lib/consent";
import { getJob, insertApplicant, listApplicants, patchApplicant } from "@/lib/data";
import type { Source } from "@/lib/domain";
import { newToken } from "@/lib/follow-up/token";
import { UniqueViolationError } from "@/lib/store/types";
import { normalizeEmail, normalizePhone } from "@/lib/normalize";

export type IntakeInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  message?: string;
  source: Source;
};

export type IntakeResult = {
  applicantId: number;
  isNew: boolean;
  /** Present only for a brand-new applicant when the follow-up channel is PAGE. Repeats never get a token back,
   * so typing someone else's email into the form cannot let you answer for them. */
  followUp: { token: string; question: string } | null;
};

export class NoJobError extends Error {
  constructor() {
    super("No job is configured");
  }
}

// shortcut: serializes intake inside one process so the find-then-insert dedupe cannot race.
// Two server processes need the unique index on email and phone that the Supabase adapter adds.
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * The only code path that creates an applicant. Dedupes on normalized email, then phone, never name.
 * A repeat submission fills gaps and logs REAPPLIED; it never resets decision, status or source.
 */
export function intakeApplicant(input: IntakeInput): Promise<IntakeResult> {
  // A second server process can slip the same person in between our check and our insert. The database's
  // unique index then refuses the insert, and a second attempt finds them and treats this as a repeat.
  return exclusive(async () => {
    try {
      return await attempt(input);
    } catch (error) {
      if (error instanceof UniqueViolationError) return attempt(input);
      throw error;
    }
  });
}

async function attempt(input: IntakeInput): Promise<IntakeResult> {
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  if (!email && !phone) throw new Error("Intake requires an email or a phone number to dedupe on");

  const job = await getJob();
  if (!job) throw new NoJobError();

  const all = await listApplicants();
  const existing =
    (email ? all.find((a) => normalizeEmail(a.email) === email) : undefined) ??
    (phone ? all.find((a) => normalizePhone(a.phone) === phone) : undefined);

  const now = new Date();
  if (existing) {
    await patchApplicant(existing.id, {
      firstName: input.firstName || existing.firstName,
      lastName: input.lastName || existing.lastName,
      email: email ?? existing.email,
      phone: input.phone || existing.phone,
      message: input.message ?? existing.message,
      consentText: CONSENT_TEXT,
      consentAt: now,
    });
    await writeActivity({ applicantId: existing.id, type: "REAPPLIED", detail: { source: input.source }, createdAt: now });
    return { applicantId: existing.id, isNew: false, followUp: null };
  }

  const created = await insertApplicant({
    firstName: input.firstName,
    lastName: input.lastName,
    email,
    phone: input.phone.trim(),
    message: input.message ?? null,
    source: input.source,
    jobId: job.id,
    consentText: CONSENT_TEXT,
    consentAt: now,
    appliedAt: now,
    followUpToken: newToken(),
  });
  await writeActivity({ applicantId: created.id, type: "APPLICATION_CREATED", detail: { source: input.source }, createdAt: now });

  let followUp: IntakeResult["followUp"] = null;
  if (job.followUpChannel === "PAGE" && job.followUpQuestion && created.followUpToken) {
    await patchApplicant(created.id, { followUpChannel: "PAGE", followUpQuestion: job.followUpQuestion, followUpSentAt: now });
    await writeActivity({ applicantId: created.id, type: "FOLLOW_UP_SENT", detail: { channel: "PAGE" }, createdAt: now });
    followUp = { token: created.followUpToken, question: job.followUpQuestion };
  }
  return { applicantId: created.id, isNew: true, followUp };
}
