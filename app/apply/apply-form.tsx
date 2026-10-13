"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { ReplyForm } from "@/components/follow-up/reply-form";

type Errors = Partial<Record<"firstName" | "lastName" | "phone" | "email" | "message", string>>;

export function ApplyForm({ source, consent }: { source: string; consent: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [followUp, setFollowUp] = useState<{ token: string; question: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setErrors({});
    setFailure(null);
    try {
      const response = await fetch("/api/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(form), source }),
      });
      if (response.ok) {
        setFollowUp((await response.json().catch(() => null))?.followUp ?? null);
        setDone(true);
      }
      else if (response.status === 400) setErrors((await response.json()).errors ?? {});
      else setFailure("Something went wrong. Please try again in a moment.");
    } catch {
      setFailure("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <>
      <div role="status" className="mt-8 flex items-start gap-3 rounded-[var(--radius-lg)] border border-line bg-sunken p-4">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
        <div>
          <p className="font-medium">Application received</p>
          <p className="mt-1 text-sm text-muted">Thanks for applying. We will be in touch soon.</p>
        </div>
      </div>
      {followUp ? <div className="mt-6"><ReplyForm token={followUp.token} question={followUp.question} /></div> : null}
      </>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-8 grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="First name" name="firstName" autoComplete="given-name" required error={errors.firstName} />
        <Input label="Last name" name="lastName" autoComplete="family-name" required error={errors.lastName} />
      </div>
      <Input label="Phone number" name="phone" type="tel" autoComplete="tel" inputMode="tel" required error={errors.phone} />
      <Input label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
      <Textarea label="Anything you'd like us to know? (optional)" name="message" maxLength={1000} error={errors.message} />
      {failure ? <p role="alert" className="text-sm text-danger">{failure}</p> : null}
      <Button type="submit" variant="primary" loading={pending} className="h-10 w-full">Submit application</Button>
      <p className="text-xs text-faint">{consent}</p>
    </form>
  );
}
