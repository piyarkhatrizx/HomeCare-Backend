import { z } from "zod";

const email = z.string().trim().email().max(254);

/** Gmail's web compose window with the To field filled in. You write and send the email yourself. */
export function gmailComposeUrl(address: string | null | undefined) {
  const parsed = email.safeParse(address ?? "");
  return parsed.success ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(parsed.data)}` : null;
}
