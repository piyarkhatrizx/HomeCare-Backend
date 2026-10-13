import { listApplicants } from "@/lib/data";
import { toE164 } from "@/lib/phone";

/** Applicants the voice agent may phone: replied Yes, not archived, with a dialable number. Only what the agent needs. */
export async function listLeads() {
  return (await listApplicants())
    .filter((a) => a.replyType === "YES" && !a.archivedAt && toE164(a.phone))
    .map((a) => ({ id: a.id, firstName: a.firstName, lastName: a.lastName, phone: toE164(a.phone)! }));
}
