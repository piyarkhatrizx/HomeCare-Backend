import type { FollowUpChannel } from "@/lib/domain";

export type Readiness = { mock: boolean; problems: string[] };

/** What a channel needs before it can really send. Mock is the default so nothing sends by accident. */
export function readiness(channel: FollowUpChannel, env: Record<string, string | undefined> = process.env): Readiness {
  if (channel === "OFF" || channel === "PAGE") return { mock: false, problems: [] };
  const live = (channel === "TEXT" ? env.SMS_MODE : env.EMAIL_MODE) === "live";
  const problems: string[] = [];
  if (live && !env.APP_BASE_URL) problems.push("APP_BASE_URL is not set, so links in messages cannot be built");
  if (live && channel === "TEXT") {
    for (const key of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_SMS_FROM"]) if (!env[key]) problems.push(`${key} is not set`);
  }
  if (live && channel === "EMAIL") {
    for (const key of ["GMAIL_ADDRESS", "GMAIL_APP_PASSWORD"]) if (!env[key]) problems.push(`${key} is not set`);
  }
  return { mock: !live, problems };
}
