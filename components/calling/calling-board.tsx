"use client";

import { ArrowDown, ArrowUp, Phone, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { OutcomeTag } from "@/components/calling/outcome-tag";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Tag } from "@/components/ui/tag";
import { toast } from "@/components/ui/toast";
import { MAX_QUEUE } from "@/lib/calls/eligibility";
import { addAll, move, remove, toggle } from "@/lib/calls/queue";
import type { CallOutcome } from "@/lib/domain";
import { isStatusColor } from "@/lib/palette";

export type CallRow = {
  id: number;
  name: string;
  phone: string;
  status: { label: string; color: string } | null;
  last: { disposition: CallOutcome | null; at: string; check: boolean } | null;
  callCount: number;
  recentCall: boolean;
  /** null means callable; otherwise why not. */
  blocked: string | null;
};

type Live = { state: "in_progress" | "done" | null; disposition: CallOutcome | null; durationSeconds: number | null; summary: string | null; check: boolean };
type Started = { ok: boolean; error?: string };

export function CallingBoard({ rows, notConfigured, testMode }: { rows: CallRow[]; notConfigured: string[] | null; testMode: boolean }) {
  const router = useRouter();
  const [queue, setQueue] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState<Record<number, Started>>({});
  const [live, setLive] = useState<Record<number, Live>>({});
  const watching = useRef<number[]>([]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const callable = rows.filter((r) => !r.blocked);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(async () => {
      const ids = watching.current;
      if (!ids.length) return;
      try {
        const response = await fetch(`/api/calls/status?ids=${ids.join(",")}`);
        if (!response.ok) return;
        const { results } = (await response.json()) as { results: (Live & { applicantId: number })[] };
        setLive((prev) => ({ ...prev, ...Object.fromEntries(results.map((r) => [r.applicantId, r])) }));
        if (results.every((r) => r.state === "done")) {
          setRunning(false);
          router.refresh();
        }
      } catch {
        // Try again on the next tick.
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [running, router]);

  async function start() {
    const recent = queue.map((id) => byId.get(id)!).filter((r) => r.recentCall);
    if (recent.length && !confirm(`${recent.map((r) => r.name).join(", ")} ${recent.length === 1 ? "was" : "were"} called in the last 24 hours. Call again?`)) return;
    setRunning(true);
    setStarted({});
    setLive({});
    try {
      const response = await fetch("/api/calls/initiate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ applicantIds: queue, confirmRecentIds: recent.map((r) => r.id) }),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error ?? "Could not start calls");
        setRunning(false);
        return;
      }
      const results = payload.results as ({ applicantId: number; ok: boolean; error?: string })[];
      setStarted(Object.fromEntries(results.map((r) => [r.applicantId, { ok: r.ok, error: r.error }])));
      const ok = results.filter((r) => r.ok).map((r) => r.applicantId);
      watching.current = ok;
      setLive(Object.fromEntries(ok.map((id) => [id, { state: "in_progress", disposition: null, durationSeconds: null, summary: null, check: false }])));
      if (!ok.length) setRunning(false);
      setQueue([]);
    } catch {
      toast.error("Could not reach the server");
      setRunning(false);
    }
  }

  if (notConfigured) {
    return <EmptyState title="Calling is not configured">{notConfigured.join(". ")}. Add these to .env.local, or set ELEVENLABS_MODE=mock to test.</EmptyState>;
  }

  const resultIds = Object.keys(started).map(Number);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div>
        {testMode ? <p role="note" className="mb-3 rounded-[var(--radius-md)] border border-line bg-sunken px-3 py-2 text-sm">Test mode: calls are simulated and nobody is phoned.</p> : null}
        {rows.length === 0 ? (
          <EmptyState title="Nobody to call yet">Applicants appear here after they answer Yes to your follow-up question.</EmptyState>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted">{callable.length} can be called</span>
              <Button size="sm" onClick={() => setQueue((q) => addAll(q, callable.map((r) => r.id)))} disabled={running || !callable.length}>Select all (up to {MAX_QUEUE})</Button>
            </div>
            <Table fixed>
              <THead>
                <TR><TH className="w-[6%]"><span className="sr-only">Select</span></TH><TH className="w-[24%]">Name</TH><TH className="w-[19%]">Phone</TH><TH className="w-[19%]">Status</TH><TH className="w-[24%]">Last call</TH><TH className="w-[8%]">Calls</TH></TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.id} className={r.blocked ? "opacity-60" : ""}>
                    <TD>
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.name}`}
                        checked={queue.includes(r.id)}
                        disabled={!!r.blocked || running || (!queue.includes(r.id) && queue.length >= MAX_QUEUE)}
                        onChange={() => setQueue((q) => toggle(q, r.id))}
                        className="size-4 accent-[var(--accent)]"
                      />
                    </TD>
                    <TD className="font-medium">
                      {r.name}
                      {r.blocked ? <div className="text-xs font-normal text-faint">{r.blocked}</div> : r.recentCall ? <div className="text-xs font-normal text-faint">Called in the last 24 hours</div> : null}
                    </TD>
                    <TD className="text-muted">{r.phone}</TD>
                    <TD>{r.status ? <Tag color={isStatusColor(r.status.color) ? r.status.color : "gray"}>{r.status.label}</Tag> : <span className="text-faint">—</span>}</TD>
                    <TD>{r.last ? <OutcomeTag disposition={r.last.disposition} check={r.last.check} /> : <span className="text-faint">Never</span>}</TD>
                    <TD className="text-muted">{r.callCount}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </>
        )}
      </div>

      <aside className="grid content-start gap-4">
        <section className="rounded-[var(--radius-lg)] border border-line p-3" aria-labelledby="queue">
          <h2 id="queue" className="mb-2 text-sm font-semibold">Queue <span className="font-normal text-muted">{queue.length}/{MAX_QUEUE}</span></h2>
          {queue.length === 0 ? (
            <p className="text-sm text-faint">Tick applicants to add them. Calls go out one at a time, in this order.</p>
          ) : (
            <ol className="grid gap-1">
              {queue.map((id, i) => (
                <li key={id} className="flex items-center gap-1 text-sm">
                  <span className="w-5 text-xs text-faint">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{byId.get(id)?.name}</span>
                  <Button size="sm" variant="ghost" aria-label="Move up" disabled={i === 0 || running} onClick={() => setQueue((q) => move(q, id, -1))}><ArrowUp className="size-3.5" /></Button>
                  <Button size="sm" variant="ghost" aria-label="Move down" disabled={i === queue.length - 1 || running} onClick={() => setQueue((q) => move(q, id, 1))}><ArrowDown className="size-3.5" /></Button>
                  <Button size="sm" variant="ghost" aria-label={`Remove ${byId.get(id)?.name}`} disabled={running} onClick={() => setQueue((q) => remove(q, id))}><X className="size-3.5" /></Button>
                </li>
              ))}
            </ol>
          )}
          <Button variant="primary" className="mt-3 w-full" disabled={!queue.length || running} loading={running} onClick={start}>
            <Phone className="size-3.5" aria-hidden />Start queue
          </Button>
        </section>

        {resultIds.length ? (
          <section className="rounded-[var(--radius-lg)] border border-line p-3" aria-labelledby="results" aria-live="polite">
            <h2 id="results" className="mb-2 text-sm font-semibold">Results</h2>
            <ul className="grid gap-2 text-sm">
              {resultIds.map((id) => {
                const s = started[id];
                const l = live[id];
                return (
                  <li key={id}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{byId.get(id)?.name ?? `Applicant ${id}`}</span>
                      {!s.ok ? <Tag color="red">Not called</Tag> : l?.state === "done" ? <OutcomeTag disposition={l.disposition} check={l.check} /> : <Tag color="blue">Calling…</Tag>}
                    </div>
                    {!s.ok ? <p className="text-xs text-muted">{s.error}</p> : l?.summary ? <p className="mt-1 whitespace-pre-line text-xs text-muted">{l.summary}</p> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </aside>
    </div>
  );
}
