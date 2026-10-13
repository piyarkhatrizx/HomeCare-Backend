/** The text message an applicant receives. Fixed wording for now (SPEC-follow-up). */
export function smsBody(input: { firstName: string; jobTitle: string; question: string; link: string }) {
  const name = input.firstName.trim() || "there";
  return `Hi ${name}, thanks for applying for ${input.jobTitle}. ${input.question.trim()} Reply YES or NO, or answer here: ${input.link}`;
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Email with Yes / No / Other links. The Yes and No links open the reply page pre-selected and still need one confirm click. */
export function emailContent(input: { firstName: string; jobTitle: string; question: string; link: string }) {
  const name = input.firstName.trim() || "there";
  const question = input.question.trim();
  const yes = `${input.link}?a=yes`;
  const no = `${input.link}?a=no`;
  const text = `Hi ${name},\n\nThanks for applying for ${input.jobTitle}.\n\n${question}\n\nYes: ${yes}\nNo: ${no}\nSomething else: ${input.link}\n`;
  const html =
    `<p>Hi ${escapeHtml(name)},</p><p>Thanks for applying for ${escapeHtml(input.jobTitle)}.</p><p><strong>${escapeHtml(question)}</strong></p>` +
    `<p><a href="${escapeHtml(yes)}">Yes</a> &nbsp;|&nbsp; <a href="${escapeHtml(no)}">No</a> &nbsp;|&nbsp; <a href="${escapeHtml(input.link)}">Something else</a></p>`;
  return { subject: "A quick question about your application", text, html };
}
