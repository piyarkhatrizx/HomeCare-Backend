"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { createStatus, deleteStatus, moveStatus, updateStatus } from "@/app/actions/statuses";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Tag } from "@/components/ui/tag";
import { toast } from "@/components/ui/toast";
import type { Status } from "@/lib/data";
import { STATUS_COLORS, isStatusColor, tagVars, type StatusColor } from "@/lib/palette";

function Swatches({ value, onPick }: { value: StatusColor; onPick: (color: StatusColor) => void }) {
  return (
    <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-1">
      {STATUS_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          title={c}
          onClick={() => onPick(c)}
          className="size-5 rounded-full border border-line-strong"
          style={{ background: tagVars(c).bg, outline: value === c ? "2px solid var(--text)" : undefined, outlineOffset: 1 }}
        />
      ))}
    </div>
  );
}

export function StatusesEditor({ statuses, counts }: { statuses: Status[]; counts: Record<number, number> }) {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [color, setColor] = useState<StatusColor>("blue");

  function run(action: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    start(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.error ?? "Something went wrong");
      else after?.();
    });
  }

  return (
    <div className="grid gap-6">
      <form
        className="grid gap-3 rounded-[var(--radius-lg)] border border-line p-4"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => createStatus({ label: name, color }), () => setName(""));
        }}
      >
        <p className="text-sm font-medium">New status</p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            aria-label="Status name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Interview set"
            maxLength={40}
            className="h-8 w-56 rounded-[var(--radius-md)] border border-line-strong bg-bg px-2.5 text-sm"
          />
          <Swatches value={color} onPick={setColor} />
          <Button type="submit" variant="primary" disabled={pending || !name.trim()}>Add status</Button>
        </div>
      </form>

      {statuses.length === 0 ? (
        <EmptyState title="No statuses yet">Add your first one above. It then appears as a dropdown on every applicant.</EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-line">
          {statuses.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <div className="flex">
                <Button size="sm" variant="ghost" aria-label={`Move ${s.label} up`} disabled={pending || i === 0} onClick={() => run(() => moveStatus({ id: s.id, direction: "up" }))}><ArrowUp className="size-3.5" /></Button>
                <Button size="sm" variant="ghost" aria-label={`Move ${s.label} down`} disabled={pending || i === statuses.length - 1} onClick={() => run(() => moveStatus({ id: s.id, direction: "down" }))}><ArrowDown className="size-3.5" /></Button>
              </div>
              <input
                aria-label={`Rename ${s.label}`}
                defaultValue={s.label}
                maxLength={40}
                onBlur={(e) => e.target.value.trim() !== s.label && run(() => updateStatus({ id: s.id, label: e.target.value }), undefined)}
                className="h-8 w-48 rounded-[var(--radius-md)] border border-transparent bg-transparent px-2 text-sm hover:border-line-strong"
              />
              <Swatches value={isStatusColor(s.color) ? s.color : "gray"} onPick={(c) => run(() => updateStatus({ id: s.id, color: c }))} />
              <Tag color={isStatusColor(s.color) ? s.color : "gray"} className={s.active ? "" : "opacity-50"}>{s.label}</Tag>
              <span className="text-xs text-faint">{counts[s.id] ?? 0} applicant{counts[s.id] === 1 ? "" : "s"}</span>
              <div className="ml-auto flex">
                <Button size="sm" variant="ghost" onClick={() => run(() => updateStatus({ id: s.id, active: !s.active }))} disabled={pending}>
                  {s.active ? <><EyeOff className="size-3.5" aria-hidden />Hide</> : <><Eye className="size-3.5" aria-hidden />Show</>}
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Delete ${s.label}`} disabled={pending} onClick={() => confirm(`Delete "${s.label}"?`) && run(() => deleteStatus(s.id))}><Trash2 className="size-3.5" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
