/**
 * Twilio signs every webhook it sends. Anything unsigned or wrongly signed is refused, so nobody can
 * fake a reply or a call result. Needs TWILIO_AUTH_TOKEN; without it every request is refused.
 * The signed URL is APP_BASE_URL (or the request's own origin) + path + query string, exactly as Twilio called it.
 */
export async function parseTwilioRequest(request: Request): Promise<{ ok: true; params: Record<string, string>; query: URLSearchParams } | { ok: false }> {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const signature = request.headers.get("x-twilio-signature");
  if (!authToken || !signature) return { ok: false };

  const params = Object.fromEntries([...(await request.formData()).entries()].map(([k, v]) => [k, String(v)]));
  const incoming = new URL(request.url);
  const base = (process.env.APP_BASE_URL ?? incoming.origin).replace(/\/+$/, "");
  const { validateRequest } = await import("twilio");
  if (!validateRequest(authToken, signature, `${base}${incoming.pathname}${incoming.search}`, params)) return { ok: false };
  return { ok: true, params, query: incoming.searchParams };
}
