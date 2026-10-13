import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 30 * 60;

/**
 * Verifies the `ElevenLabs-Signature` header: "t=<unix seconds>,v0=<hex>", where v0 is HMAC-SHA256 of
 * "<t>.<raw body>" with the webhook secret. The timestamp must be recent, which blocks replayed requests.
 *
 * Written from memory of ElevenLabs' docs, which I could not confirm in full. Verify against a real signed
 * webhook before going live (Checkpoint G); only this file would change.
 */
export function verifySignature(rawBody: string, header: string | null, secret: string | undefined, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((part) => part.trim().split("=") as [string, string]));
  const timestamp = Number(parts.t);
  if (!Number.isInteger(timestamp) || !parts.v0) return false;
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(parts.v0);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** For tests and the mock: builds a header the verifier accepts. */
export function signBody(rawBody: string, secret: string, timestamp = Math.floor(Date.now() / 1000)) {
  return `t=${timestamp},v0=${createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex")}`;
}
