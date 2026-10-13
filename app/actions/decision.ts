"use server";

import { z } from "zod";
import { writeActivity } from "@/lib/activity";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { findApplicant, patchApplicant } from "@/lib/data";
import { DECISIONS, type Decision } from "@/lib/domain";
import { refresh } from "@/lib/revalidate";

const schema = z.object({ applicantId: z.number().int().positive(), decision: z.enum(DECISIONS) });

/** Sets the decision. Choosing the value the applicant already has returns them to PENDING. */
export async function setDecision(input: { applicantId: number; decision: Decision }): Promise<ActionResult<{ decision: Decision }>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("Invalid decision");

  const applicant = await findApplicant(parsed.data.applicantId);
  if (!applicant) return fail("Applicant not found");

  const next: Decision = applicant.decision === parsed.data.decision ? "PENDING" : parsed.data.decision;
  if (next === applicant.decision) return ok({ decision: next });

  await patchApplicant(applicant.id, { decision: next });
  await writeActivity({ applicantId: applicant.id, type: "DECISION_CHANGED", detail: { from: applicant.decision, to: next }, actor: "Owner" });
  refresh("/applicants", `/candidates/${applicant.id}`, "/calling");
  return ok({ decision: next });
}
