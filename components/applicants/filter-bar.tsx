"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DECISIONS, SOURCES, sourceLabel } from "@/lib/domain";
import type { Status } from "@/lib/data";
import { REPLY_FILTERS } from "@/lib/list-params";

const replyLabel = { YES: "Replied Yes", NO: "Replied No", OTHER: "Replied Other", WAITING: "Waiting for reply", NONE: "Not asked" } as const;

const field = "h-8 rounded-[var(--radius-md)] border border-line-strong bg-bg px-2 text-sm text-fg hover:border-muted";

/** All state lives in the URL, so a filtered view can be refreshed or shared. */
export function FilterBar({ statuses }: { statuses: Status[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  function set(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(next.size ? `${pathname}?${next}` : pathname);
  }

  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => set("q", q), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <label className="relative">
        <span className="sr-only">Search applicants</span>
        <Search className="pointer-events-none absolute left-2 top-2 size-4 text-faint" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search name, email, phone"
          className={`${field} w-64 pl-8`}
        />
      </label>
      <select aria-label="Decision" className={field} value={params.get("decision") ?? ""} onChange={(e) => set("decision", e.target.value)}>
        <option value="">All decisions</option>
        {DECISIONS.map((d) => <option key={d} value={d}>{d[0] + d.slice(1).toLowerCase()}</option>)}
      </select>
      <select aria-label="Status" className={field} value={params.get("status") ?? ""} onChange={(e) => set("status", e.target.value)}>
        <option value="">All statuses</option>
        <option value="none">No status</option>
        {statuses.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      <select aria-label="Reply" className={field} value={params.get("reply") ?? ""} onChange={(e) => set("reply", e.target.value)}>
        <option value="">All replies</option>
        {REPLY_FILTERS.map((r) => <option key={r} value={r}>{replyLabel[r]}</option>)}
      </select>
      <select aria-label="Source" className={field} value={params.get("source") ?? ""} onChange={(e) => set("source", e.target.value)}>
        <option value="">All sources</option>
        {SOURCES.map((s) => <option key={s} value={s}>{sourceLabel[s]}</option>)}
      </select>
    </div>
  );
}
