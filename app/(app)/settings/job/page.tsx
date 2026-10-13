import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getJob } from "@/lib/data";
import { JobForm } from "./job-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Job settings" };

export default async function JobSettingsPage() {
  const job = await getJob();
  return (
    <>
      <PageHeader title="Job" description="Shown at the top of the apply page." />
      {job ? <JobForm job={job} /> : <EmptyState title="No job yet">Run `npm run seed` to create the starting job.</EmptyState>}
    </>
  );
}
