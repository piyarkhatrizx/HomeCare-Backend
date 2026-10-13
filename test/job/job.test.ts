import { beforeEach, describe, expect, it, vi } from "vitest";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const input = { title: "Home Health Aide", location: "Akron, OH", description: "Visit clients.", open: true };

beforeEach(() => {
  freshProject();
});

describe("updateJob", () => {
  it("saves and the apply page data sees it", async () => {
    const data = await import("@/lib/data");
    const { updateJob } = await import("@/app/actions/job");
    await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    expect(await updateJob(input)).toMatchObject({ ok: true });
    expect(await data.getJob()).toMatchObject({ title: "Home Health Aide", location: "Akron, OH", status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
  });

  it("closing stops applications", async () => {
    const data = await import("@/lib/data");
    const { updateJob } = await import("@/app/actions/job");
    await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    await updateJob({ ...input, open: false });
    expect((await data.getJob())?.status).toBe("CLOSED");
  });

  it("rejects an empty title and fails clearly with no job", async () => {
    const data = await import("@/lib/data");
    const { updateJob } = await import("@/app/actions/job");
    expect(await updateJob(input)).toEqual({ ok: false, error: "No job is configured" });
    await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    expect(await updateJob({ ...input, title: "  " })).toEqual({ ok: false, error: "Job title is required" });
  });
});
