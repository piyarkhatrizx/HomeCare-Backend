"use client";

import { Send } from "lucide-react";
import { useTransition } from "react";
import { resendFollowUp } from "@/app/actions/follow-up";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

export function ResendButton({ applicantId, label }: { applicantId: number; label: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      loading={pending}
      onClick={() => start(async () => { const r = await resendFollowUp(applicantId); if (r.ok) toast.success("Follow-up sent"); else toast.error(r.error); })}
    >
      <Send className="size-3.5" aria-hidden />{label}
    </Button>
  );
}
