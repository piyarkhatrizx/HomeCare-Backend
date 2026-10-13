import { beforeEach, describe, expect, it, vi } from "vitest";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

async function load() {
  const data = await import("@/lib/data");
  const { setDecision } = await import("@/app/actions/decision");
  await data.insertApplicant({
    firstName: "Ada", lastName: "L", email: "a@x.com", phone: "3305550101", message: null, source: "INDEED",
    jobId: 1, consentText: null, consentAt: null, appliedAt: new Date(),
  });
  return { data, setDecision };
}

beforeEach(() => {
  freshProject();
});

describe("setDecision", () => {
  it("approves and logs the change", async () => {
    const { data, setDecision } = await load();
    expect(await setDecision({ applicantId: 1, decision: "APPROVED" })).toEqual({ ok: true, data: { decision: "APPROVED" } });
    expect((await data.findApplicant(1))?.decision).toBe("APPROVED");
    expect((await data.listActivity(1))[0]).toMatchObject({ type: "DECISION_CHANGED", detail: { from: "PENDING", to: "APPROVED" }, actor: "Owner" });
  });

  it("choosing the same value again returns to Pending", async () => {
    const { data, setDecision } = await load();
    await setDecision({ applicantId: 1, decision: "DECLINED" });
    await setDecision({ applicantId: 1, decision: "DECLINED" });
    expect((await data.findApplicant(1))?.decision).toBe("PENDING");
  });

  it("switching from approved to declined goes straight across", async () => {
    const { data, setDecision } = await load();
    await setDecision({ applicantId: 1, decision: "APPROVED" });
    await setDecision({ applicantId: 1, decision: "DECLINED" });
    expect((await data.findApplicant(1))?.decision).toBe("DECLINED");
  });

  it("setting Pending on a pending applicant changes nothing and logs nothing", async () => {
    const { data, setDecision } = await load();
    await setDecision({ applicantId: 1, decision: "PENDING" });
    expect(await data.listActivity(1)).toHaveLength(0);
  });

  it("rejects invalid input and unknown applicants", async () => {
    const { setDecision } = await load();
    expect(await setDecision({ applicantId: 1, decision: "MAYBE" as never })).toEqual({ ok: false, error: "Invalid decision" });
    expect(await setDecision({ applicantId: -1, decision: "APPROVED" })).toMatchObject({ ok: false });
    expect(await setDecision({ applicantId: 99, decision: "APPROVED" })).toEqual({ ok: false, error: "Applicant not found" });
  });
});
