import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

let dir: string;

async function load() {
  vi.resetModules();
  vi.stubEnv("STORE_DRIVER", "csv");
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  return { data: await import("@/lib/data"), activity: await import("@/lib/activity") };
}

const person = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  phone: "3305550101",
  message: null,
  source: "APPLY_FORM" as const,
  jobId: null,
  consentText: null,
  consentAt: null,
  appliedAt: new Date("2026-10-01T12:00:00.000Z"),
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "hcb-data-"));
  fs.mkdirSync(path.join(dir, "data"));
});

describe("data layer", () => {
  it("new applicants default to PENDING with no status", async () => {
    const { data } = await load();
    const a = await data.insertApplicant(person);
    expect(a).toMatchObject({ id: 1, decision: "PENDING", statusId: null, archivedAt: null });
    expect(a.appliedAt.toISOString()).toBe("2026-10-01T12:00:00.000Z");
  });

  it("patch updates fields, clears with null, and bumps updatedAt", async () => {
    const { data } = await load();
    await data.insertApplicant(person);
    const a = await data.patchApplicant(1, { decision: "APPROVED", statusId: 3 });
    expect(a).toMatchObject({ decision: "APPROVED", statusId: 3 });
    expect((await data.patchApplicant(1, { statusId: null }))?.statusId).toBeNull();
    expect(a!.updatedAt.getTime()).toBeGreaterThan(person.appliedAt.getTime());
  });

  it("an empty statuses table is valid", async () => {
    const { data } = await load();
    expect(await data.listStatuses()).toEqual([]);
  });

  it("statuses sort by order and round-trip active", async () => {
    const { data } = await load();
    await data.insertStatus({ label: "B", color: "blue", order: 2, active: true });
    await data.insertStatus({ label: "A", color: "red", order: 1, active: false });
    const list = await data.listStatuses();
    expect(list.map((s) => s.label)).toEqual(["A", "B"]);
    expect(list[0].active).toBe(false);
  });

  it("notes filter by applicant and pin", async () => {
    const { data } = await load();
    const n = await data.insertNote({ applicantId: 1, body: "hi", pinned: false, createdAt: new Date() });
    await data.insertNote({ applicantId: 2, body: "other", pinned: false, createdAt: new Date() });
    await data.patchNote(n.id, { pinned: true });
    const mine = await data.listNotes(1);
    expect(mine).toHaveLength(1);
    expect(mine[0].pinned).toBe(true);
  });

  it("call logs find by conversation id", async () => {
    const { data } = await load();
    await data.insertCallLog({
      applicantId: 1, direction: "OUTBOUND", source: "AUTO", disposition: null, durationSeconds: null,
      phoneNumber: "+13305550101", notes: null, summary: null, conversationId: "conv_1",
      startedAt: new Date(), endedAt: null,
    });
    expect((await data.findCallLogByConversation("conv_1"))?.source).toBe("AUTO");
    expect(await data.findCallLogByConversation("nope")).toBeNull();
  });

  it("writeActivity stores detail and a null actor for system writes", async () => {
    const { data, activity } = await load();
    await activity.writeActivity({ applicantId: 1, type: "APPLICATION_CREATED", detail: { source: "APPLY_FORM" } });
    const [row] = await data.listActivity(1);
    expect(row).toMatchObject({ type: "APPLICATION_CREATED", actor: null, detail: { source: "APPLY_FORM" } });
  });

  it("a corrupt detail_json does not break the timeline", async () => {
    const { data } = await load();
    fs.writeFileSync(path.join(dir, "data", "activity.csv"), "id,applicant_id,type,detail_json,actor,created_at\n1,1,NOTE_ADDED,{oops,,2026-10-01T00:00:00.000Z\n");
    expect((await data.listActivity())[0].detail).toEqual({});
  });
});
