"use client";

import { useState, useTransition } from "react";
import { addNote } from "@/app/actions/notes";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

export function NoteComposer({ applicantId }: { applicantId: number }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  function submit() {
    if (!text.trim()) return;
    start(async () => {
      const result = await addNote({ applicantId, body: text });
      if (result.ok) {
        setText("");
        toast.success("Note added");
      } else toast.error(result.error);
    });
  }

  return (
    <div className="grid gap-2">
      <Textarea label="Add a note" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} placeholder="Write a note about this applicant" />
      <div className="flex justify-end"><Button variant="primary" size="sm" onClick={submit} loading={pending} disabled={!text.trim()}>Add note</Button></div>
    </div>
  );
}
