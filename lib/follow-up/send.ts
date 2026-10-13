import { writeActivity } from "@/lib/activity";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { findApplicant, getJob, patchApplicant } from "@/lib/data";
import { readiness } from "./config";
import { sendEmail } from "./email";
import { emailContent, smsBody } from "./message";
import { sendSms } from "./sms";
import { newToken } from "./token";

const baseUrl = () => (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/**
 * Sends the follow-up on the job's current channel (TEXT or EMAIL). Never throws for a delivery problem:
 * the error is stored on the applicant (with a Resend button) so a provider outage can't lose an application.
 */
export async function sendFollowUp(applicantId: number): Promise<ActionResult<{ channel: "TEXT" | "EMAIL"; mock: boolean }>> {
  const [applicant, job] = [await findApplicant(applicantId), await getJob()];
  if (!applicant) return fail("Applicant not found");
  if (!job || (job.followUpChannel !== "TEXT" && job.followUpChannel !== "EMAIL")) return fail("Follow-up is not set to text or email");
  if (!job.followUpQuestion) return fail("Type the follow-up question in Settings first");

  const channel = job.followUpChannel;
  const problems = readiness(channel).problems;
  const problem = problems[0] ?? (channel === "TEXT" ? (applicant.phone ? null : "This applicant has no phone number") : applicant.email ? null : "This applicant has no email address");

  const token = applicant.followUpToken ?? newToken();
  const link = `${baseUrl()}/reply/${token}`;
  const now = new Date();

  try {
    if (problem) throw new Error(problem);
    const input = { firstName: applicant.firstName, jobTitle: job.title, question: job.followUpQuestion, link };
    const { mock } =
      channel === "TEXT"
        ? await sendSms({ to: applicant.phone!, body: smsBody(input) })
        : await sendEmail({ to: applicant.email!, ...emailContent(input) });
    await patchApplicant(applicant.id, { followUpToken: token, followUpChannel: channel, followUpQuestion: job.followUpQuestion, followUpSentAt: now, followUpError: null });
    await writeActivity({ applicantId: applicant.id, type: "FOLLOW_UP_SENT", detail: { channel, mock }, createdAt: now });
    return ok({ channel, mock });
  } catch (error) {
    const message = (error instanceof Error ? error.message : "Could not send").slice(0, 300);
    await patchApplicant(applicant.id, { followUpToken: token, followUpError: message });
    await writeActivity({ applicantId: applicant.id, type: "FOLLOW_UP_FAILED", detail: { channel, error: message }, createdAt: now });
    return fail(message);
  }
}

/** Called once for each brand-new applicant. Does nothing unless the channel is TEXT or EMAIL. */
export async function sendFollowUpIfConfigured(applicantId: number) {
  const job = await getJob();
  if (job?.followUpChannel === "TEXT" || job?.followUpChannel === "EMAIL") await sendFollowUp(applicantId);
}
