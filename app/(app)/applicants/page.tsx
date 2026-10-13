import Link from "next/link";
import { Suspense } from "react";
import { DecisionButtons } from "@/components/applicants/decision-buttons";
import { ReplyTag } from "@/components/applicants/reply-tag";
import { DecisionTag } from "@/components/applicants/decision-tag";
import { FilterBar } from "@/components/applicants/filter-bar";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusPicker } from "@/components/applicants/status-picker";
import { listApplicants, listStatuses } from "@/lib/data";
import { sourceLabel } from "@/lib/domain";
import { formatDate, formatPhone } from "@/lib/format";
import { parseListParams, queryApplicants } from "@/lib/list-params";

export const dynamic = "force-dynamic";
export const metadata = { title: "Applicants" };

export default async function ApplicantsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = parseListParams(await searchParams);
  const [all, statuses] = await Promise.all([listApplicants(), listStatuses()]);
  const rows = queryApplicants(all, params);
  const filtered = params.q || params.decision || params.reply || params.source || params.status !== null;

  return (
    <>
      <PageHeader title="Applicants" description={`${rows.length} ${rows.length === 1 ? "applicant" : "applicants"}`} />
      <Suspense>
        <FilterBar statuses={statuses} />
      </Suspense>
      {rows.length === 0 ? (
        <EmptyState title={filtered ? "No applicants match" : "No applicants yet"}>
          {filtered ? "Try clearing a filter or searching for something else." : "Applicants appear here when someone submits the apply form."}
        </EmptyState>
      ) : (
        <Table fixed>
          <THead>
            <TR>
              <TH className="w-[17%]">Name</TH>
              <TH className="w-[25%]">Contact</TH>
              <TH className="w-[11%]">Applied</TH>
              <TH className="w-[15%]">Reply</TH>
              <TH className="w-[10%]">Decision</TH>
              <TH className="w-[13%]">Status</TH>
              <TH className="w-[9%]"><span className="sr-only">Actions</span></TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((a) => {
              return (
                <TR key={a.id}>
                  <TD>
                    <Link href={`/candidates/${a.id}`} className="font-medium hover:underline">
                      {`${a.firstName} ${a.lastName}`.trim() || "Unnamed"}
                    </Link>
                  </TD>
                  <TD className="text-muted">
                    <div>{a.email ?? "No email"}</div>
                    <div>{a.phone ? formatPhone(a.phone) : "No phone"}</div>
                  </TD>
                  <TD className="text-muted">
                    <div>{formatDate(a.appliedAt)}</div>
                    <div className="text-xs">{sourceLabel[a.source]}</div>
                  </TD>
                  <TD><ReplyTag applicant={a} /></TD>
                  <TD><DecisionTag decision={a.decision} /></TD>
                  <TD><StatusPicker applicantId={a.id} statusId={a.statusId} statuses={statuses} /></TD>
                  <TD className="text-right"><DecisionButtons applicantId={a.id} decision={a.decision} compact /></TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      )}
    </>
  );
}
