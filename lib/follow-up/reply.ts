import { z } from "zod";
import { writeActivity } from "@/lib/activity";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { findApplicant, getJob, patchApplicant, type Applicant } from "@/lib/data";
import { REPLY_CHANNELS, REPLY_TYPES, type ReplyChannel, type ReplyType } from "@/lib/domain";

const answer = z
  .object({ type: z.enum(REPLY_TYPES), text: z.string().trim().max(500, "Keep your answer under 500 characters").optional() })
  .refine((v) => v.type !== "OTHER" || !!v.text, { message: "Type your answer first", path: ["text"] });

export type ReplyInput = { applicantId: number; type: string; text?: string; channel: ReplyChannel };

/**
 * The only way an answer is stored. Latest answer wins; every answer is logged.
 * The question asked is kept with the answer, so editing the question later never rewrites history.
 */
export async function recordReply(input: ReplyInput): Promise<ActionResult<{ type: ReplyType }>> {
  const parsed = answer.safeParse({ type: input.type, text: input.text });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  if (!REPLY_CHANNELS.includes(input.channel)) return fail("Invalid channel");

  const applicant = await findApplicant(input.applicantId);
  if (!applicant) return fail("Applicant not found");

  const question = applicant.followUpQuestion ?? (await getJob())?.followUpQuestion ?? null;
  const text = parsed.data.type === "OTHER" ? parsed.data.text! : null;
  const now = new Date();
  await patchApplicant(applicant.id, {
    followUpQuestion: question,
    replyType: parsed.data.type,
    replyText: text,
    replyChannel: input.channel,
    repliedAt: now,
  });
  await writeActivity({
    applicantId: applicant.id,
    type: "REPLY_RECORDED",
    detail: { type: parsed.data.type, text, channel: input.channel, question },
    actor: input.channel === "MANUAL" ? "Owner" : null,
    createdAt: now,
  });
  return ok({ type: parsed.data.type });
}

/** What the reply page shows: the question as asked (or the current one if none was asked yet). */
export async function questionFor(applicant: Applicant) {
  return applicant.followUpQuestion ?? (await getJob())?.followUpQuestion ?? null;
}
