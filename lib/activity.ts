import { insertActivity } from "@/lib/data";
import type { ActivityType } from "@/lib/domain";

/** The only way an activity row is written. actor is null for system writes (intake, webhooks). */
export function writeActivity(input: {
  applicantId: number;
  type: ActivityType;
  detail?: Record<string, unknown>;
  actor?: string | null;
  createdAt?: Date;
}) {
  return insertActivity({
    applicantId: input.applicantId,
    type: input.type,
    detail: input.detail ?? {},
    actor: input.actor ?? null,
    createdAt: input.createdAt ?? new Date(),
  });
}
