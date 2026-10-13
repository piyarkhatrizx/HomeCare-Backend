"use client";

import { useState, useTransition } from "react";
import { updateJob } from "@/app/actions/job";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import type { Job } from "@/lib/data";

export function JobForm({ job }: { job: Job }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(job.status === "OPEN");

  return (
    <form
      className="grid max-w-xl gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        start(async () => {
          const result = await updateJob({
            title: String(form.get("title")),
            location: String(form.get("location")),
            description: String(form.get("description")),
            open,
          });
          if (result.ok) toast.success("Saved");
          else toast.error(result.error);
        });
      }}
    >
      <Input label="Job title" name="title" defaultValue={job.title} required maxLength={120} />
      <Input label="Location" name="location" defaultValue={job.location ?? ""} maxLength={120} />
      <Textarea label="Description (optional)" name="description" defaultValue={job.description ?? ""} rows={6} maxLength={2000} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} className="size-4 accent-[var(--accent)]" />
        Accepting applications
      </label>
      <div><Button type="submit" variant="primary" loading={pending}>Save</Button></div>
    </form>
  );
}
