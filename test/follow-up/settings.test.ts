import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCsvStore } from "@/lib/store/csv";
import { readiness } from "@/lib/follow-up/config";
import { smsBody } from "@/lib/follow-up/message";
import { newToken } from "@/lib/follow-up/token";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(() => {
  freshProject();
});

describe("token", () => {
  it("is 43 url-safe characters and unique", () => {
    const tokens = new Set(Array.from({ length: 1000 }, newToken));
    expect(tokens.size).toBe(1000);
    for (const t of tokens) expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe("intake tokens", () => {
  it("gives each new applicant a token and a repeat keeps theirs", async () => {
    const data = await import("@/lib/data");
    const { intakeApplicant } = await import("@/lib/intake");
    await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    const base = { firstName: "A", lastName: "B", email: "a@x.com", phone: "3305550101", source: "INDEED" as const };
    const first = await intakeApplicant(base);
    const second = await intakeApplicant({ ...base, email: "c@x.com", phone: "2165550000" });
    const a = (await data.findApplicant(first.applicantId))!;
    const b = (await data.findApplicant(second.applicantId))!;
    expect(a.followUpToken).toHaveLength(43);
    expect(a.followUpToken).not.toBe(b.followUpToken);
    await intakeApplicant(base);
    expect((await data.findApplicant(first.applicantId))?.followUpToken).toBe(a.followUpToken);
    expect((await data.findApplicantByToken(a.followUpToken!))?.id).toBe(a.id);
    expect(await data.findApplicantByToken("nope")).toBeNull();
    expect(await data.findApplicantByToken("")).toBeNull();
  });
});

describe("saveFollowUpSettings", () => {
  async function load() {
    const data = await import("@/lib/data");
    const { saveFollowUpSettings } = await import("@/app/actions/follow-up");
    return { data, saveFollowUpSettings };
  }

  it("saves channel and question", async () => {
    const { data, saveFollowUpSettings } = await load();
    await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    expect(await saveFollowUpSettings({ channel: "TEXT", question: "  Can you work weekends?  " })).toMatchObject({ ok: true });
    expect(await data.getJob()).toMatchObject({ followUpChannel: "TEXT", followUpQuestion: "Can you work weekends?" });
  });

  it("needs a question unless the channel is OFF", async () => {
    const { data, saveFollowUpSettings } = await load();
    await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    expect(await saveFollowUpSettings({ channel: "PAGE", question: "  " })).toEqual({ ok: false, error: "Type the question you want to ask" });
    expect(await saveFollowUpSettings({ channel: "OFF", question: "" })).toMatchObject({ ok: true });
  });

  it("rejects a bad channel, a too-long question, and a missing job", async () => {
    const { data, saveFollowUpSettings } = await load();
    expect(await saveFollowUpSettings({ channel: "TEXT", question: "x" })).toEqual({ ok: false, error: "No job is configured" });
    await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    expect(await saveFollowUpSettings({ channel: "FAX", question: "x" })).toMatchObject({ ok: false });
    expect(await saveFollowUpSettings({ channel: "TEXT", question: "x".repeat(301) })).toMatchObject({ ok: false });
  });
});

describe("readiness", () => {
  it("OFF and PAGE need nothing", () => {
    expect(readiness("PAGE", {})).toEqual({ mock: false, problems: [] });
  });
  it("defaults to mock with no problems reported", () => {
    expect(readiness("TEXT", {})).toEqual({ mock: true, problems: [] });
  });
  it("live mode lists what is missing", () => {
    const r = readiness("TEXT", { SMS_MODE: "live" });
    expect(r.mock).toBe(false);
    expect(r.problems).toHaveLength(4);
    expect(readiness("EMAIL", { EMAIL_MODE: "live", APP_BASE_URL: "https://x", GMAIL_ADDRESS: "a", GMAIL_APP_PASSWORD: "b" }).problems).toEqual([]);
  });
});

describe("smsBody", () => {
  it("builds the fixed message and copes with a blank name", () => {
    expect(smsBody({ firstName: "Ada", jobTitle: "Caregiver", question: " Weekends? ", link: "https://x/r/t" })).toBe(
      "Hi Ada, thanks for applying for Caregiver. Weekends? Reply YES or NO, or answer here: https://x/r/t",
    );
    expect(smsBody({ firstName: " ", jobTitle: "J", question: "Q", link: "L" })).toContain("Hi there,");
  });
});

describe("csv adapter migration", () => {
  it("adds columns missing from an older file instead of failing", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hcb-mig-"));
    fs.writeFileSync(path.join(dir, "jobs.csv"), "id,title,location,description,status\n1,Old job,,,OPEN\n");
    const store = createCsvStore(dir);
    expect((await store.selectAll("jobs"))[0]).toMatchObject({ title: "Old job", follow_up_channel: "", follow_up_question: "" });
    expect(fs.readFileSync(path.join(dir, "jobs.csv"), "utf8").split("\n")[0]).toContain("follow_up_channel");
    await store.update("jobs", 1, { follow_up_channel: "PAGE" });
    expect((await store.selectOne("jobs", { id: "1" }))?.follow_up_channel).toBe("PAGE");
  });
});
