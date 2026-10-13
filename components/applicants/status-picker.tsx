"use client";

import { useTransition } from "react";
import { setApplicantStatus } from "@/app/actions/statuses";
import { toast } from "@/components/ui/toast";
import type { Status } from "@/lib/data";
import { isStatusColor, tagVars } from "@/lib/palette";

/** Native select styled as the current status tag. Hidden statuses stay visible only on applicants that have them. */
export function StatusPicker({ applicantId, statusId, statuses }: { applicantId: number; statusId: number | null; statuses: Status[] }) {
  const [pending, start] = useTransition();
  const current = statuses.find((s) => s.id === statusId);
  const options = statuses.filter((s) => s.active || s.id === statusId);
  const vars = current && isStatusColor(current.color) ? tagVars(current.color) : null;

  return (
    <select
      aria-label="Status"
      value={statusId ?? ""}
      disabled={pending}
      onChange={(event) =>
        start(async () => {
          const result = await setApplicantStatus({ applicantId, statusId: event.target.value ? Number(event.target.value) : null });
          if (!result.ok) toast.error(result.error);
        })
      }
      className="h-6 w-full max-w-40 cursor-pointer rounded-[var(--radius-sm)] border border-transparent px-1.5 text-xs font-medium hover:border-line-strong disabled:opacity-60"
      style={vars ? { background: vars.bg, color: vars.fg } : { background: "transparent", color: "var(--text-faint)" }}
    >
      <option value="">{options.length ? "No status" : "No statuses yet"}</option>
      {options.map((s) => (
        <option key={s.id} value={s.id} style={{ background: "var(--bg)", color: "var(--text)" }}>{s.label}{s.active ? "" : " (hidden)"}</option>
      ))}
    </select>
  );
}
