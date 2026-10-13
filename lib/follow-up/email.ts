import { SendError } from "./sms";

export async function sendEmail(input: { to: string; subject: string; text: string; html: string }): Promise<{ mock: boolean }> {
  if (process.env.EMAIL_MODE !== "live") {
    console.log(`[mock email] to ${input.to} | ${input.subject}\n${input.text}`);
    return { mock: true };
  }

  const { default: nodemailer } = await import("nodemailer");
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: process.env.GMAIL_ADDRESS, pass: process.env.GMAIL_APP_PASSWORD },
  });
  try {
    await transport.sendMail({ from: process.env.GMAIL_ADDRESS, to: input.to, subject: input.subject, text: input.text, html: input.html });
  } catch (error) {
    throw new SendError(error instanceof Error ? error.message : "Gmail could not send the email");
  }
  return { mock: false };
}
