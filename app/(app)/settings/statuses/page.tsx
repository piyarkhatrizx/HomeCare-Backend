import { PageHeader } from "@/components/ui/page-header";
import { listApplicants, listStatuses } from "@/lib/data";
import { StatusesEditor } from "./statuses-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Statuses" };

export default async function StatusesPage() {
  const [statuses, applicants] = await Promise.all([listStatuses(), listApplicants()]);
  const counts = Object.fromEntries(statuses.map((s) => [s.id, applicants.filter((a) => a.statusId === s.id).length]));
  return (
    <>
      <PageHeader title="Statuses" description="Your own labels for where each applicant stands. Each applicant has at most one." />
      <StatusesEditor statuses={statuses} counts={counts} />
    </>
  );
}
