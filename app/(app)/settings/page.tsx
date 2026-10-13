import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Settings" };

const ITEMS = [
  { href: "/settings/statuses", title: "Statuses", body: "Create your own colored statuses for applicants." },
  { href: "/settings/follow-up", title: "Follow-up", body: "The question applicants answer after they apply, and how it reaches them." },
  { href: "/settings/job", title: "Job", body: "Edit the job title, location and description shown on the apply page." },
];

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-3 sm:grid-cols-2">
        {ITEMS.map((item) => (
          <Link key={item.href} href={item.href} className="rounded-[var(--radius-lg)] border border-line p-4 transition-colors hover:bg-hover">
            <p className="font-medium">{item.title}</p>
            <p className="mt-1 text-sm text-muted">{item.body}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
