import { notFound } from "next/navigation";
import { ReplyForm } from "@/components/follow-up/reply-form";
import { findApplicantByToken, getJob } from "@/lib/data";
import { questionFor } from "@/lib/follow-up/reply";

export const dynamic = "force-dynamic";
export const metadata = { title: "Quick question", robots: { index: false } };

export default async function ReplyPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ a?: string }> }) {
  const [{ token }, { a }] = await Promise.all([params, searchParams]);
  const applicant = await findApplicantByToken(token);
  if (!applicant) notFound();

  const [question, job] = [await questionFor(applicant), await getJob()];
  const confirm = a === "yes" ? "YES" : a === "no" ? "NO" : null;

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      {job ? <p className="mb-2 text-sm text-muted">{job.title}</p> : null}
      {question ? (
        <ReplyForm
          token={token}
          question={question}
          confirm={confirm}
          current={applicant.replyType ? { type: applicant.replyType, text: applicant.replyText ?? undefined } : null}
        />
      ) : (
        <p>There is no question to answer right now.</p>
      )}
    </main>
  );
}
