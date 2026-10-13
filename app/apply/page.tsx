import { ApplyForm } from "./apply-form";
import { CONSENT_TEXT } from "@/lib/consent";
import { getJob } from "@/lib/data";
import { parseSource } from "@/lib/application-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Apply" };

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ source?: string | string[] }> }) {
  const params = await searchParams;
  const [job, source] = [await getJob(), parseSource(Array.isArray(params.source) ? params.source[0] : params.source)];

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      {job && job.status === "OPEN" ? (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          {job.location ? <p className="mt-1 text-sm text-muted">{job.location}</p> : null}
          {job.description ? <p className="mt-4 whitespace-pre-line text-sm">{job.description}</p> : null}
          <ApplyForm source={source} consent={CONSENT_TEXT} />
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">Applications are closed</h1>
          <p className="mt-2 text-sm text-muted">This position is not accepting applications right now.</p>
        </>
      )}
    </main>
  );
}
