import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "@/lib/follow-up/email";
import { sendSms } from "@/lib/follow-up/sms";

afterEach(() => vi.restoreAllMocks());

describe("providers in mock mode", () => {
  it("sms logs instead of sending, and normalizes the number", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await sendSms({ to: "(330) 555-0101", body: "hi" })).toEqual({ mock: true });
    expect(log.mock.calls[0][0]).toBe("[mock sms] to +13305550101: hi");
  });

  it("sms rejects a number it cannot dial", async () => {
    await expect(sendSms({ to: "123", body: "hi" })).rejects.toThrow("No valid phone number");
  });

  it("email logs instead of sending", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await sendEmail({ to: "a@x.com", subject: "S", text: "T", html: "<p>T</p>" })).toEqual({ mock: true });
    expect(String(log.mock.calls[0][0])).toContain("[mock email] to a@x.com");
  });
});
