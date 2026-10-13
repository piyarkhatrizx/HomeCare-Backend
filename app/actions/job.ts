"use server";

import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getJob, patchJob } from "@/lib/data";
import { refresh } from "@/lib/revalidate";

const schema = z.object({
  title: z.string().trim().min(1, "Job title is required").max(120),
  location: z.string().trim().max(120),
  description: z.string().trim().max(2000, "Keep the description under 2000 characters"),
  open: z.boolean(),
});

export async function updateJob(input: z.input<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const job = await getJob();
  if (!job) return fail("No job is configured");
  const { open, ...fields } = parsed.data;
  await patchJob(job.id, { ...fields, status: open ? "OPEN" : "CLOSED" });
  refresh("/apply", "/settings/job");
  return ok();
}
