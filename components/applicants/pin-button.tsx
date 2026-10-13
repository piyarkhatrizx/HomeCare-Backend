"use client";

import { Pin } from "lucide-react";
import { useTransition } from "react";
import { togglePinNote } from "@/app/actions/notes";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

export function PinButton({ noteId, pinned }: { noteId: number; pinned: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-label={pinned ? "Unpin note" : "Pin note"}
      aria-pressed={pinned}
      disabled={pending}
      onClick={() => start(async () => { const r = await togglePinNote(noteId); if (!r.ok) toast.error(r.error); })}
    >
      <Pin className={`size-3.5 ${pinned ? "fill-current" : ""}`} aria-hidden />
    </Button>
  );
}
