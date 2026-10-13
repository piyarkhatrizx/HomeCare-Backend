import { z } from "zod";
import { SOURCES, type Source } from "@/lib/domain";
import { normalizePhone } from "@/lib/normalize";

/** Sources a public visitor may claim via ?source=. MANUAL is for the owner only. */
const PUBLIC_SOURCES: readonly Source[] = ["APPLY_FORM", "INDEED", "LINKEDIN", "REFERRAL"];

/** "indeed" -> INDEED. Anything unknown falls back to APPLY_FORM. Display-only, never trusted for anything else. */
export function parseSource(value: unknown): Source {
  const upper = typeof value === "string" ? value.trim().toUpperCase() : "";
  return PUBLIC_SOURCES.includes(upper as Source) && SOURCES.includes(upper as Source) ? (upper as Source) : "APPLY_FORM";
}

export const applicationSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((value) => normalizePhone(value) !== null, "Enter a valid 10-digit phone number"),
  email: z.string().trim().email("Enter a valid email address").max(254),
  message: z
    .string()
    .trim()
    .max(1000, "Keep your message under 1000 characters")
    .optional()
    .transform((value) => value || undefined),
  source: z.string().optional(),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;
