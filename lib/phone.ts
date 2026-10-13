import { normalizePhone } from "@/lib/normalize";

/** US numbers only for now: "+1" plus ten digits, or null when the number cannot be dialed. */
export function toE164(phone: string | null | undefined) {
  const digits = normalizePhone(phone);
  return digits ? `+1${digits}` : null;
}
