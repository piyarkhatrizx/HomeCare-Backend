import Link from "next/link";
import { notFound } from "next/navigation";
import { DecisionButtons } from "@/components/applicants/decision-buttons";
import { DecisionTag } from "@/components/applicants/decision-tag";
import { CallButton } from "@/components/outreach/call-button";
import { EmailButton } from "@/components/outreach/email-button";
import { OutcomeTag } from "@/components/calling/outcome-tag";
import { CopyReplyLink } from "@/components/applicants/copy-link";
import { ManualReply } from "@/components/applicants/manual-reply";
import { ReplyTag } from "@/components/applicants/reply-tag";
import { NoteComposer } from "@/components/applicants/note-composer";
import { PinButton } from "@/components/applicants/pin-button";
import { ResendButton } from "@/components/applicants/resend-button";
import { StatusPicker } from "@/components/applicants/status-picker";
import { findApplicant, getJob, listActivity, listCallLogs, listNotes, listStatuses } from "@/lib/data";
import { sourceLabel } from "@/lib/domain";
import { formatDateTime, formatPhone } from "@/lib/format";
import { sortNotes } from "@/lib/notes";
import { toE164 } from "@/lib/phone";
import { describeActivity } from "@/lib/timeline";

export const dynamic = "force-dynamic";

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const applicantId = /^[1-9]\d*$/.test(id) ? Number(id) : null;
  const applicant = applicantId ? await findApplicant(applicantId) : null;
  if (!applicant) notFound();

  const [statuses, notes, activity, job, calls] = await Promise.all([listStatuses(), listNotes(applicant.id), listActivity(applicant.id), getJob(), listCallLogs(applicant.id)]);
  const sendable = job?.followUpChannel === "TEXT" || job?.followUpChannel === "EMAIL";
  const name = `${applicant.firstName} ${applicant.lastName}`.trim() || "Unnamed applicant";
  const timeline = [...activity].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);

  return (
    <>
      <Link href="/applicants" className="text-sm text-muted hover:text-fg">← Applicants</Link>
      <header className="mb-6 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <DecisionTag decision={applicant.decision} />
            <StatusPicker applicantId={applicant.id} statusId={applicant.statusId} statuses={statuses} />
            <span className="text-xs text-faint">{sourceLabel[applicant.source]} · applied {formatDateTime(applicant.appliedAt)}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CallButton applicantId={applicant.id} name={name} phone={applicant.phone ? formatPhone(applicant.phone) : ""} hasPhone={!!toE164(applicant.phone)} wrongNumber={calls.some((c) => c.disposition === "WRONG_NUMBER")} />
          <EmailButton applicantId={applicant.id} email={applicant.email} />
          <DecisionButtons applicantId={applicant.id} decision={applicant.decision} />
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="grid content-start gap-8">
          <section aria-labelledby="notes">
            <h2 id="notes" className="mb-3 text-sm font-semibold text-muted">Notes</h2>
            <NoteComposer applicantId={applicant.id} />
            {notes.length === 0 ? (
              <p className="mt-4 text-sm text-faint">No notes yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-line">
                {sortNotes(notes).map((n) => (
                  <li key={n.id} className="flex items-start gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-wrap break-words text-sm">{n.body}</p>
                      <p className="mt-1 text-xs text-faint">{formatDateTime(n.createdAt)}</p>
                    </div>
                    <PinButton noteId={n.id} pinned={n.pinned} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="calls">
            <h2 id="calls" className="mb-3 text-sm font-semibold text-muted">Calls</h2>
            {calls.length === 0 ? (
              <p className="text-sm text-faint">No calls yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-line">
                {[...calls].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).map((c) => (
                  <li key={c.id} className="px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <OutcomeTag disposition={c.disposition} check={(c.notes ?? "").startsWith("Check this call")} />
                      <span className="text-xs text-faint">{c.source === "AUTO" ? "Voice agent" : "You"} · {formatDateTime(c.startedAt)}{c.durationSeconds !== null ? ` · ${c.durationSeconds}s` : ""}</span>
                    </div>
                    {c.summary ? <p className="mt-1 whitespace-pre-line text-muted">{c.summary}</p> : null}
                    {c.notes && !c.notes.startsWith("Check this call") ? <p className="mt-1 text-muted">{c.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="activity">
            <h2 id="activity" className="mb-3 text-sm font-semibold text-muted">Activity</h2>
            <ol className="grid gap-2 border-l border-line pl-4">
              {timeline.map((r) => (
                <li key={r.id} className="text-sm">
                  {describeActivity(r)}
                  <span className="ml-2 text-xs text-faint">{formatDateTime(r.createdAt)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="grid content-start gap-4 text-sm">
          <section aria-labelledby="contact">
            <h2 id="contact" className="mb-2 text-sm font-semibold text-muted">Contact</h2>
            <dl className="grid gap-2">
              <div><dt className="text-xs text-faint">Phone</dt><dd>{applicant.phone ? formatPhone(applicant.phone) : "None"}</dd></div>
              <div><dt className="text-xs text-faint">Email</dt><dd className="break-all">{applicant.email ?? "None"}</dd></div>
            </dl>
          </section>
          <section aria-labelledby="followup">
            <h2 id="followup" className="mb-2 text-sm font-semibold text-muted">Follow-up question</h2>
            {applicant.followUpQuestion ? <p className="mb-2">{applicant.followUpQuestion}</p> : <p className="mb-2 text-faint">Not asked yet.</p>}
            <div className="mb-2 flex items-center gap-2"><ReplyTag applicant={applicant} /></div>
            <dl className="mb-3 grid gap-1 text-xs text-faint">
              {applicant.followUpSentAt ? <div>Asked {formatDateTime(applicant.followUpSentAt)} via {applicant.followUpChannel?.toLowerCase()}</div> : null}
              {applicant.repliedAt ? <div>Answered {formatDateTime(applicant.repliedAt)} via {applicant.replyChannel?.toLowerCase()}</div> : null}
              {applicant.followUpError ? <div className="text-danger">Send failed: {applicant.followUpError}</div> : null}
            </dl>
            <div className="grid gap-3">
              <div className="flex flex-wrap gap-2">
                {sendable ? <ResendButton applicantId={applicant.id} label={applicant.followUpSentAt && !applicant.followUpError ? "Send again" : applicant.followUpError ? "Resend" : "Send now"} /> : null}
                {applicant.followUpToken ? <CopyReplyLink token={applicant.followUpToken} /> : null}
              </div>
              <ManualReply applicantId={applicant.id} current={applicant.replyType} />
            </div>
          </section>
          <section aria-labelledby="message">
            <h2 id="message" className="mb-2 text-sm font-semibold text-muted">Their message</h2>
            <p className="whitespace-pre-wrap break-words">{applicant.message ?? <span className="text-faint">No message</span>}</p>
          </section>
          {applicant.consentAt ? (
            <section aria-labelledby="consent">
              <h2 id="consent" className="mb-2 text-sm font-semibold text-muted">Consent</h2>
              <p className="text-xs text-faint">Agreed {formatDateTime(applicant.consentAt)}: {applicant.consentText}</p>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}
