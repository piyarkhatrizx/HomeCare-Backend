"use server";

import { writeActivity } from "@/lib/activity";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { findApplicant } from "@/lib/data";
import { gmailComposeUrl } from "@/lib/gmail-link";
import { refresh } from "@/lib/revalidate";

export async function logEmailOpened(applicantId: number): Promise<ActionResult> {
  if (!Number.isInteger(applicantId) || applicantId <= 0) return fail("Invalid request");
  const applicant = await findApplicant(applicantId);
  if (!applicant) return fail("Applicant not found");
  if (!gmailComposeUrl(applicant.email)) return fail("This applicant has no email address");
  await writeActivity({ applicantId, type: "EMAIL_OPENED", actor: "Owner" });
  refresh(`/candidates/${applicantId}`);
  return ok();
}
