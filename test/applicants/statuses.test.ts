import { beforeEach, describe, expect, it, vi } from "vitest";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

async function load() {
  const data = await import("@/lib/data");
  const actions = await import("@/app/actions/statuses");
  await data.insertApplicant({
    firstName: "Ada", lastName: "L", email: "a@x.com", phone: "3305550101", message: null, source: "INDEED",
    jobId: 1, consentText: null, consentAt: null, appliedAt: new Date(),
  });
  return { data, ...actions };
}

beforeEach(() => {
  freshProject();
});

describe("statuses", () => {
  it("creates statuses in order and rejects bad input and duplicate names", async () => {
    const { data, createStatus } = await load();
    expect(await createStatus({ label: " Interview set ", color: "green" })).toMatchObject({ ok: true });
    await createStatus({ label: "Hired", color: "blue" });
    expect((await data.listStatuses()).map((s) => [s.label, s.order])).toEqual([["Interview set", 1], ["Hired", 2]]);
    expect(await createStatus({ label: "interview SET", color: "red" })).toEqual({ ok: false, error: "A status with that name already exists" });
    expect(await createStatus({ label: "", color: "red" })).toMatchObject({ ok: false });
    expect(await createStatus({ label: "X", color: "magenta" })).toMatchObject({ ok: false });
    expect(await createStatus({ label: "x".repeat(41), color: "red" })).toMatchObject({ ok: false });
  });

  it("renames, recolors and hides", async () => {
    const { data, createStatus, updateStatus } = await load();
    await createStatus({ label: "A", color: "gray" });
    await updateStatus({ id: 1, label: "B", color: "teal", active: false });
    expect((await data.listStatuses())[0]).toMatchObject({ label: "B", color: "teal", active: false });
    expect(await updateStatus({ id: 1, color: "nope" })).toMatchObject({ ok: false });
    expect(await updateStatus({ id: 9, label: "Z" })).toEqual({ ok: false, error: "Status not found" });
  });

  it("reorders neighbours", async () => {
    const { data, createStatus, moveStatus } = await load();
    for (const label of ["A", "B", "C"]) await createStatus({ label, color: "gray" });
    await moveStatus({ id: 3, direction: "up" });
    expect((await data.listStatuses()).map((s) => s.label)).toEqual(["A", "C", "B"]);
    await moveStatus({ id: 1, direction: "up" }); // already first: no-op
    expect((await data.listStatuses()).map((s) => s.label)).toEqual(["A", "C", "B"]);
  });

  it("assigns, clears and logs with label snapshots; one status per applicant", async () => {
    const { data, createStatus, setApplicantStatus } = await load();
    await createStatus({ label: "A", color: "gray" });
    await createStatus({ label: "B", color: "red" });
    await setApplicantStatus({ applicantId: 1, statusId: 1 });
    await setApplicantStatus({ applicantId: 1, statusId: 2 });
    expect((await data.findApplicant(1))?.statusId).toBe(2);
    await setApplicantStatus({ applicantId: 1, statusId: null });
    expect((await data.findApplicant(1))?.statusId).toBeNull();
    const log = await data.listActivity(1);
    expect(log.map((r) => r.detail.to)).toEqual(["A", "B", null]);
    expect(log[1].detail).toMatchObject({ from: "A", fromStatusId: 1, toStatusId: 2 });
  });

  it("refuses hidden or unknown statuses and applicants", async () => {
    const { createStatus, updateStatus, setApplicantStatus } = await load();
    await createStatus({ label: "A", color: "gray" });
    await updateStatus({ id: 1, active: false });
    expect(await setApplicantStatus({ applicantId: 1, statusId: 1 })).toEqual({ ok: false, error: "That status is not available" });
    expect(await setApplicantStatus({ applicantId: 1, statusId: 99 })).toMatchObject({ ok: false });
    expect(await setApplicantStatus({ applicantId: 99, statusId: null })).toEqual({ ok: false, error: "Applicant not found" });
  });

  it("blocks deleting an in-use status but deletes an unused one", async () => {
    const { data, createStatus, setApplicantStatus, deleteStatus } = await load();
    await createStatus({ label: "A", color: "gray" });
    await createStatus({ label: "B", color: "gray" });
    await setApplicantStatus({ applicantId: 1, statusId: 1 });
    expect(await deleteStatus(1)).toEqual({ ok: false, error: "1 applicant uses this status. Hide it instead." });
    expect(await deleteStatus(2)).toMatchObject({ ok: true });
    expect((await data.listStatuses()).map((s) => s.label)).toEqual(["A"]);
  });

  it("works with zero statuses", async () => {
    const { data } = await load();
    expect(await data.listStatuses()).toEqual([]);
    expect((await data.findApplicant(1))?.statusId).toBeNull();
  });
});
