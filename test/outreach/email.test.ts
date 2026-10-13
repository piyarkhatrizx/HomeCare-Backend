import { beforeEach, describe, expect, it, vi } from "vitest";
import { gmailComposeUrl } from "@/lib/gmail-link";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe("gmailComposeUrl", () => {
  it("builds the compose link", () => {
    expect(gmailComposeUrl("ada@example.com")).toBe("https://mail.google.com/mail/?view=cm&fs=1&to=ada%40example.com");
  });
  it("encodes plus signs and other odd characters so the address stays intact", () => {
    expect(gmailComposeUrl("ada+jobs@example.com")).toContain("to=ada%2Bjobs%40example.com");
    expect(gmailComposeUrl("a&b=c@example.com")).toBeNull(); // would otherwise inject a second URL parameter
  });
  it("trims, and refuses blanks and non-addresses", () => {
    expect(gmailComposeUrl("  ada@example.com ")).toContain("ada%40example.com");
    for (const bad of [null, undefined, "", "   ", "not-an-email", "a@b", "x@y.com&bcc=evil@z.com"]) expect(gmailComposeUrl(bad)).toBeNull();
  });
});

describe("logEmailOpened", () => {
  beforeEach(() => {
    freshProject();
  });

  async function load(email: string | null) {
    const data = await import("@/lib/data");
    const { logEmailOpened } = await import("@/app/actions/email");
    await data.insertApplicant({ firstName: "A", lastName: "B", email, phone: "3305550101", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    return { data, logEmailOpened };
  }

  it("writes exactly one EMAIL_OPENED row per click", async () => {
    const { data, logEmailOpened } = await load("a@x.com");
    expect(await logEmailOpened(1)).toMatchObject({ ok: true });
    expect(await logEmailOpened(1)).toMatchObject({ ok: true });
    const rows = (await data.listActivity(1)).filter((r) => r.type === "EMAIL_OPENED");
    expect(rows).toHaveLength(2);
    expect(rows[0].actor).toBe("Owner");
  });

  it("refuses an applicant with no email, an unknown one, and a bad id", async () => {
    const { data, logEmailOpened } = await load(null);
    expect(await logEmailOpened(1)).toEqual({ ok: false, error: "This applicant has no email address" });
    expect(await logEmailOpened(9)).toEqual({ ok: false, error: "Applicant not found" });
    expect(await logEmailOpened(0)).toEqual({ ok: false, error: "Invalid request" });
    expect(await data.listActivity(1)).toHaveLength(0);
  });
});
