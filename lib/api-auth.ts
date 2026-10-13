import { timingSafeEqual } from "node:crypto";

/**
 * Shared-secret auth for the two endpoints the ElevenLabs agent calls
 * (GET /api/leads). It is sent
 * in AGENT_API_KEY as `Authorization: Bearer <key>`.
 */
export function isAuthorized(request: Request) {
  const key = process.env.AGENT_API_KEY;
  if (!key) return false;
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(provided);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}
