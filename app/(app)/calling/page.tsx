import { CallingBoard, type CallRow } from "@/components/calling/calling-board";
import { OutcomeTag } from "@/components/calling/outcome-tag";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { checkEligibility } from "@/lib/calls/eligibility";
import { latestCall } from "@/lib/calls/summary";
import { listApplicants, listCallLogs, listStatuses } from "@/lib/data";
import { callingReadiness } from "@/lib/elevenlabs";
import { formatDateTime, formatPhone } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Calling" };

export default async function CallingPage() {
  const [applicants, logs, statuses] = await Promise.all([listApplicants(), listCallLogs(), listStatuses()]);
  const readiness = callingReadiness();
  const statusById = new Map(statuses.map((s) => [s.id, s]));
  const autoLogs = logs.filter((c) => c.source === "AUTO");

  const rows: CallRow[] = applicants
    .filter((a) => a.replyType === "YES" && !a.archivedAt)
    .sort((a, b) => a.appliedAt.getTime() - b.appliedAt.getTime())
    .map((a) => {
      const mine = autoLogs.filter((c) => c.applicantId === a.id);
      const check = checkEligibility(a, logs);
      const last = latestCall(mine);
      const status = a.statusId ? statusById.get(a.statusId) : undefined;
      return {
        id: a.id,
        name: `${a.firstName} ${a.lastName}`.trim() || "Unnamed",
        phone: a.phone ? formatPhone(a.phone) : "No phone",
        status: status ? { label: status.label, color: status.color } : null,
        last: last ? { disposition: last.disposition, at: last.startedAt.toISOString(), check: last.check } : null,
        callCount: mine.length,
        recentCall: check.ok && check.recentCall,
        blocked: check.ok ? null : check.reason,
      };
    });

  const nameById = new Map(applicants.map((a) => [a.id, `${a.firstName} ${a.lastName}`.trim()]));
  const recent = [...autoLogs].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).slice(0, 15);

  return (
    <>
      <PageHeader title="Calling" description="The voice agent phones the applicants who answered Yes. Calls only start when you press Start queue." />
      <CallingBoard rows={rows} notConfigured={readiness.ready ? null : readiness.problems} testMode={readiness.mock} />

      {recent.length ? (
        <section className="mt-10" aria-labelledby="recent">
          <h2 id="recent" className="mb-3 text-sm font-semibold text-muted">Recent calls</h2>
          <Table fixed>
            <THead><TR><TH className="w-[30%]">Applicant</TH><TH className="w-[30%]">Outcome</TH><TH className="w-[15%]">Length</TH><TH className="w-[25%]">When</TH></TR></THead>
            <TBody>
              {recent.map((c) => (
                <TR key={c.id}>
                  <TD>{nameById.get(c.applicantId) || `Applicant ${c.applicantId}`}</TD>
                  <TD><OutcomeTag disposition={c.disposition} check={(c.notes ?? "").startsWith("Check this call")} /></TD>
                  <TD className="text-muted">{c.durationSeconds !== null ? `${c.durationSeconds}s` : "—"}</TD>
                  <TD className="text-muted">{formatDateTime(c.startedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </section>
      ) : null}
    </>
  );
}
