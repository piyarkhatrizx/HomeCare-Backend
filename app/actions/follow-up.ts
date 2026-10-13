"use server";

import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getJob, patchJob } from "@/lib/data";
import { FOLLOW_UP_CHANNELS } from "@/lib/domain";
import { sendFollowUp } from "@/lib/follow-up/send";
import { recordReply } from "@/lib/follow-up/reply";
import { refresh } from "@/lib/revalidate";

const schema = z
  .object({
    channel: z.enum(FOLLOW_UP_CHANNELS),
    question: z.string().trim().max(300, "Keep the question under 300 characters"),
  })
  .refine((v) => v.channel === "OFF" || v.question.length > 0, { message: "Type the question you want to ask", path: ["question"] });

export async function saveFollowUpSettings(input: { channel: string; question: string }): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const job = await getJob();
  if (!job) return fail("No job is configured");
  await patchJob(job.id, { followUpChannel: parsed.data.channel, followUpQuestion: parsed.data.question || null });
  refresh("/settings/follow-up", "/apply");
  return ok();
}

/** For when an applicant tells the owner their answer by phone. Logged as channel MANUAL. */
export async function setReplyManually(input: { applicantId: number; type: string; text?: string }): Promise<ActionResult> {
  const result = await recordReply({ ...input, channel: "MANUAL" });
  if (!result.ok) return result;
  refresh("/applicants", `/candidates/${input.applicantId}`, "/calling");
  return ok();
}

/** Owner pressed Resend (after a failure, or to ask again). */
export async function resendFollowUp(applicantId: number): Promise<ActionResult> {
  if (!Number.isInteger(applicantId) || applicantId <= 0) return fail("Invalid request");
  const result = await sendFollowUp(applicantId);
  refresh(`/candidates/${applicantId}`, "/applicants");
  return result.ok ? ok() : result;
}
