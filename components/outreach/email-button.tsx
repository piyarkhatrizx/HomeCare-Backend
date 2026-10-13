"use client";

import { Mail } from "lucide-react";
import { logEmailOpened } from "@/app/actions/email";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { gmailComposeUrl } from "@/lib/gmail-link";

/** Opens Gmail with their address filled in. Nothing is sent by the app; it only notes on the timeline that you opened a draft. */
export function EmailButton({ applicantId, email }: { applicantId: number; email: string | null }) {
  const url = gmailComposeUrl(email);
  if (!url) {
    return <Tooltip text="No email address on file"><Button disabled><Mail className="size-3.5" aria-hidden />Email</Button></Tooltip>;
  }
  return (
    <Button
      onClick={() => {
        // Must run inside the click, or the browser blocks the new tab.
        window.open(url, "_blank", "noopener,noreferrer");
        void logEmailOpened(applicantId);
      }}
    >
      <Mail className="size-3.5" aria-hidden />Email
    </Button>
  );
}
