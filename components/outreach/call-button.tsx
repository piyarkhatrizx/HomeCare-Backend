"use client";

import { Phone } from "lucide-react";
import { useState } from "react";
import { CallPanel } from "@/components/outreach/call-panel";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

/** Opens the call panel. Disabled when there is no number to dial. */
export function CallButton({ applicantId, name, phone, hasPhone, wrongNumber }: {
  applicantId: number; name: string; phone: string; hasPhone: boolean; wrongNumber: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!hasPhone) {
    return <Tooltip text="No phone number on file"><Button disabled><Phone className="size-3.5" aria-hidden />Call</Button></Tooltip>;
  }
  return (
    <>
      <Button onClick={() => setOpen(true)}><Phone className="size-3.5" aria-hidden />Call</Button>
      <CallPanel applicantId={applicantId} name={name} phone={phone} wrongNumber={wrongNumber} open={open} onOpenChange={setOpen} />
    </>
  );
}
