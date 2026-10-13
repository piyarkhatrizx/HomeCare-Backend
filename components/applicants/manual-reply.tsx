"use client";

import { useState, useTransition } from "react";
import { setReplyManually } from "@/app/actions/follow-up";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { ReplyType } from "@/lib/domain";

/** For when they tell you their answer by phone. */
export function ManualReply({ applicantId, current }: { applicantId: number; current: ReplyType | null }) {
  const [type, setType] = useState<string>(current ?? "");
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await setReplyManually({ applicantId, type, text });
          if (result.ok) { toast.success("Answer saved"); setText(""); } else toast.error(result.error);
        });
      }}
    >
      <label className="grid gap-1 text-xs font-medium text-muted">
        Set their answer yourself
        <select value={type} onChange={(e) => setType(e.target.value)} className="h-8 rounded-[var(--radius-md)] border border-line-strong bg-bg px-2 text-sm font-normal text-fg">
          <option value="" disabled>Choose…</option>
          <option value="YES">Yes</option>
          <option value="NO">No</option>
          <option value="OTHER">Other</option>
        </select>
      </label>
      {type === "OTHER" ? (
        <input aria-label="Their answer" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="What they said" className="h-8 rounded-[var(--radius-md)] border border-line-strong bg-bg px-2 text-sm" />
      ) : null}
      <div><Button size="sm" type="submit" disabled={!type || pending || (type === "OTHER" && !text.trim())}>Save answer</Button></div>
    </form>
  );
}
