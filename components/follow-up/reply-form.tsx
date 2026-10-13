"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

type Answer = { type: "YES" | "NO" | "OTHER"; text?: string };

const labels = { YES: "Yes", NO: "No", OTHER: "your answer" } as const;

/**
 * Yes / No buttons and an Other box. Shared by /reply/[token] and the /apply success screen.
 * `confirm` (used by email links) pre-selects Yes or No and needs one more click, so a mail scanner
 * opening the link can never answer for the applicant.
 */
export function ReplyForm({ token, question, current, confirm }: { token: string; question: string; current?: Answer | null; confirm?: "YES" | "NO" | null }) {
  const [other, setOther] = useState(current?.type === "OTHER" ? current.text ?? "" : "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Answer | null>(null);

  async function send(answer: Answer) {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/reply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, ...answer }),
      });
      if (response.ok) setDone(answer);
      else setError((await response.json().catch(() => null))?.error ?? "Something went wrong. Please try again.");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-line bg-sunken p-4">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
        <div>
          <p className="font-medium">Thanks, we got {labels[done.type]}.</p>
          <p className="mt-1 text-sm text-muted">You can close this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <p className="text-base font-medium">{question}</p>
      {confirm ? (
        <div className="grid gap-2">
          <p className="text-sm text-muted">Tap to confirm your answer: <strong>{labels[confirm]}</strong></p>
          <Button variant="primary" className="h-10" loading={pending} onClick={() => send({ type: confirm })}>Confirm {labels[confirm]}</Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button variant={current?.type === "YES" ? "primary" : "secondary"} className="h-10" disabled={pending} onClick={() => send({ type: "YES" })}>Yes</Button>
          <Button variant={current?.type === "NO" ? "primary" : "secondary"} className="h-10" disabled={pending} onClick={() => send({ type: "NO" })}>No</Button>
        </div>
      )}
      <div className="grid gap-2 border-t border-line pt-4">
        <Textarea label="Something else? Type your answer" value={other} onChange={(e) => setOther(e.target.value)} rows={3} maxLength={500} />
        <div><Button disabled={pending || !other.trim()} onClick={() => send({ type: "OTHER", text: other })}>Send</Button></div>
      </div>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
