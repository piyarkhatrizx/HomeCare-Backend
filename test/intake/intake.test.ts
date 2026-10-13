import { beforeEach, describe, expect, it } from "vitest";
import { freshProject } from "../helpers";

const person = { firstName: "Ada", lastName: "Lovelace", email: "Ada@Example.com", phone: "(330) 555-0101", source: "INDEED" as const };

async function load() {
  const data = await import("@/lib/data");
  const intake = await import("@/lib/intake");
  await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
  return { data, intake };
}

beforeEach(() => {
  freshProject();
});

describe("intakeApplicant", () => {
  it("creates a pending applicant with consent, source and an activity row", async () => {
    const { data, intake } = await load();
    const result = await intake.intakeApplicant({ ...person, message: "hello" });
    expect(result).toMatchObject({ isNew: true });
    const [a] = await data.listApplicants();
    expect(a).toMatchObject({ decision: "PENDING", statusId: null, source: "INDEED", email: "ada@example.com", message: "hello", jobId: 1 });
    expect(a.consentText).toContain("contacted");
    expect(a.consentAt).toBeInstanceOf(Date);
    expect((await data.listActivity(a.id)).map((r) => r.type)).toEqual(["APPLICATION_CREATED"]);
  });

  it("dedupes on email, ignoring case", async () => {
    const { data, intake } = await load();
    await intake.intakeApplicant(person);
    const again = await intake.intakeApplicant({ ...person, email: "ADA@example.com", phone: "4405559999" });
    expect(again.isNew).toBe(false);
    expect(await data.listApplicants()).toHaveLength(1);
  });

  it("dedupes on phone when the email differs", async () => {
    const { data, intake } = await load();
    await intake.intakeApplicant(person);
    await intake.intakeApplicant({ ...person, email: "other@example.com", phone: "330-555-0101" });
    expect(await data.listApplicants()).toHaveLength(1);
  });

  it("never dedupes on name alone", async () => {
    const { data, intake } = await load();
    await intake.intakeApplicant(person);
    await intake.intakeApplicant({ ...person, email: "x@example.com", phone: "2165550000" });
    expect(await data.listApplicants()).toHaveLength(2);
  });

  it("a repeat keeps decision, status and source, and logs REAPPLIED", async () => {
    const { data, intake } = await load();
    const { applicantId } = await intake.intakeApplicant(person);
    await data.patchApplicant(applicantId, { decision: "APPROVED", statusId: 4 });
    await intake.intakeApplicant({ ...person, source: "LINKEDIN", message: "second try" });
    const a = (await data.findApplicant(applicantId))!;
    expect(a).toMatchObject({ decision: "APPROVED", statusId: 4, source: "INDEED", message: "second try" });
    expect((await data.listActivity(applicantId)).map((r) => r.type)).toEqual(["APPLICATION_CREATED", "REAPPLIED"]);
  });

  it("a repeat without a message does not erase the earlier one", async () => {
    const { data, intake } = await load();
    const { applicantId } = await intake.intakeApplicant({ ...person, message: "keep me" });
    await intake.intakeApplicant(person);
    expect((await data.findApplicant(applicantId))?.message).toBe("keep me");
  });

  it("20 concurrent identical submissions create one applicant", async () => {
    const { data, intake } = await load();
    const results = await Promise.all(Array.from({ length: 20 }, () => intake.intakeApplicant(person)));
    expect(await data.listApplicants()).toHaveLength(1);
    expect(results.filter((r) => r.isNew)).toHaveLength(1);
  });

  it("fails clearly when no job exists", async () => {
    const intake = await import("@/lib/intake");
    await expect(intake.intakeApplicant(person)).rejects.toThrow(/No job/);
  });
});
