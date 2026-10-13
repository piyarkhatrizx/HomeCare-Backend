import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getJob } from "@/lib/data";
import { FOLLOW_UP_CHANNELS } from "@/lib/domain";
import { readiness } from "@/lib/follow-up/config";
import { FollowUpForm } from "./follow-up-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Follow-up" };

export default async function FollowUpSettingsPage() {
  const job = await getJob();
  const status = Object.fromEntries(FOLLOW_UP_CHANNELS.map((c) => [c, readiness(c)]));
  return (
    <>
      <PageHeader title="Follow-up" description="A question applicants answer after they apply. You see their answer next to each applicant." />
      {job ? (
        <FollowUpForm jobTitle={job.title} channel={job.followUpChannel} question={job.followUpQuestion ?? ""} status={status} />
      ) : (
        <EmptyState title="No job yet">Run `npm run seed` to create the starting job.</EmptyState>
      )}
    </>
  );
}
