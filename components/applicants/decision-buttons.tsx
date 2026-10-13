"use client";

import { Check, X } from "lucide-react";
import { useTransition } from "react";
import { setDecision } from "@/app/actions/decision";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { Decision } from "@/lib/domain";

/** Approve / Decline. Pressing the active one again returns the applicant to Pending. */
export function DecisionButtons({ applicantId, decision, compact }: { applicantId: number; decision: Decision; compact?: boolean }) {
  const [pending, start] = useTransition();

  function choose(next: Decision) {
    start(async () => {
      const result = await setDecision({ applicantId, decision: next });
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <div className="flex gap-1">
      <Button size="sm" title="Approve" variant={decision === "APPROVED" ? "primary" : "secondary"} aria-pressed={decision === "APPROVED"} disabled={pending} onClick={() => choose("APPROVED")}>
        <Check className="size-3.5" aria-hidden />{compact ? <span className="sr-only">Approve</span> : "Approve"}
      </Button>
      <Button size="sm" title="Decline" variant={decision === "DECLINED" ? "danger" : "secondary"} aria-pressed={decision === "DECLINED"} disabled={pending} onClick={() => choose("DECLINED")}>
        <X className="size-3.5" aria-hidden />{compact ? <span className="sr-only">Decline</span> : "Decline"}
      </Button>
    </div>
  );
}
