"use client";

import { useState, useTransition } from "react";
import { saveFollowUpSettings } from "@/app/actions/follow-up";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import type { FollowUpChannel } from "@/lib/domain";
import { smsBody } from "@/lib/follow-up/message";

const OPTIONS: { value: FollowUpChannel; title: string; body: string }[] = [
  { value: "OFF", title: "Off", body: "Don't ask a follow-up question." },
  { value: "PAGE", title: "On the page", body: "Shown right after they submit the apply form." },
  { value: "TEXT", title: "Text message", body: "Sent automatically after they apply. They can tap the link or reply YES or NO." },
  { value: "EMAIL", title: "Email", body: "Sent automatically after they apply, with Yes, No and Other links." },
];

type Status = Record<string, { mock: boolean; problems: string[] }>;

export function FollowUpForm({ jobTitle, channel: initial, question: initialQuestion, status }: { jobTitle: string; channel: FollowUpChannel; question: string; status: Status }) {
  const [channel, setChannel] = useState(initial);
  const [question, setQuestion] = useState(initialQuestion);
  const [pending, start] = useTransition();
  const info = status[channel];

  return (
    <form
      className="grid max-w-xl gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await saveFollowUpSettings({ channel, question });
          if (result.ok) toast.success("Saved");
          else toast.error(result.error);
        });
      }}
    >
      <Textarea label="Your question" value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} maxLength={300} placeholder="Are you able to work weekends?" hint="Applicants answer Yes, No, or Other (they type a reply)." />

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-xs font-medium text-muted">How should it reach them?</legend>
        {OPTIONS.map((o) => (
          <label key={o.value} className={`flex cursor-pointer items-start gap-3 rounded-[var(--radius-lg)] border p-3 ${channel === o.value ? "border-accent bg-selected" : "border-line hover:bg-hover"}`}>
            <input type="radio" name="channel" value={o.value} checked={channel === o.value} onChange={() => setChannel(o.value)} className="mt-1 accent-[var(--accent)]" />
            <span>
              <span className="block text-sm font-medium">{o.title}</span>
              <span className="block text-sm text-muted">{o.body}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {info && (info.mock || info.problems.length > 0) ? (
        <div role="note" className="rounded-[var(--radius-lg)] border border-line bg-sunken p-3 text-sm">
          {info.mock ? <p>Test mode: nothing is actually sent. The applicant&apos;s page shows a link you can copy and open yourself.</p> : null}
          {info.problems.map((p) => <p key={p} className="text-danger">{p}</p>)}
        </div>
      ) : null}

      {channel === "TEXT" && question.trim() ? (
        <div>
          <p className="mb-1 text-xs font-medium text-muted">Preview</p>
          <p className="rounded-[var(--radius-lg)] border border-line p-3 text-sm">
            {smsBody({ firstName: "Ada", jobTitle, question, link: "https://your-site/reply/…" })}
          </p>
        </div>
      ) : null}

      <div><Button type="submit" variant="primary" loading={pending}>Save</Button></div>
    </form>
  );
}
