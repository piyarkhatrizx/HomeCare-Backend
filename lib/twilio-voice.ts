type Env = Record<string, string | undefined>;

/** TWILIO_MODE=mock (default) never talks to Twilio. Live needs all of these. */
export function voiceReadiness(env: Env = process.env) {
  const live = env.TWILIO_MODE === "live";
  const keys = ["TWILIO_ACCOUNT_SID", "TWILIO_API_KEY_SID", "TWILIO_API_KEY_SECRET", "TWILIO_TWIML_APP_SID", "TWILIO_CALLER_ID", "TWILIO_AUTH_TOKEN", "APP_BASE_URL"];
  const problems = live ? keys.filter((key) => !env[key]).map((key) => `${key} is not set`) : [];
  return { mock: !live, problems, ready: problems.length === 0 };
}

const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export const emptyTwiml = () => "<Response/>";

/** TwiML that rings one number, shows your Twilio number as caller ID, and reports back to `actionUrl` when it ends. */
export function dialTwiml(input: { to: string; callerId: string; actionUrl: string }) {
  return `<Response><Dial callerId="${xml(input.callerId)}" timeout="25" answerOnBridge="true" action="${xml(input.actionUrl)}"><Number>${xml(input.to)}</Number></Dial></Response>`;
}

export const sayAndHangUp = (message: string) => `<Response><Say>${xml(message)}</Say><Hangup/></Response>`;

/** A short-lived token that lets the browser place calls through our TwiML app. Identity may only use letters, digits, underscore. */
export async function makeAccessToken(env: Env = process.env, identity = "owner", ttlSeconds = 3600) {
  const { default: twilio } = await import("twilio");
  const { AccessToken } = twilio.jwt;
  const token = new AccessToken(env.TWILIO_ACCOUNT_SID!, env.TWILIO_API_KEY_SID!, env.TWILIO_API_KEY_SECRET!, { identity, ttl: ttlSeconds });
  token.addGrant(new AccessToken.VoiceGrant({ outgoingApplicationSid: env.TWILIO_TWIML_APP_SID!, incomingAllow: false }));
  return token.toJwt();
}
