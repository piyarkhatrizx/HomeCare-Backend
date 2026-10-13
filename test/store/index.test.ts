import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("store driver switch", () => {
  it("supabase without a connection string fails with a clear message", async () => {
    vi.stubEnv("STORE_DRIVER", "supabase");
    vi.stubEnv("SUPABASE_DB_URL", "");
    await expect(import("@/lib/store")).rejects.toThrow(/SUPABASE_DB_URL/);
  });

  it("supabase with a connection string is chosen lazily and does not connect until used", async () => {
    vi.stubEnv("STORE_DRIVER", "supabase");
    vi.stubEnv("SUPABASE_DB_URL", "postgres://user:pass@localhost:1/none");
    const { store } = await import("@/lib/store");
    expect(typeof store.selectAll).toBe("function");
  });

  it("unknown driver is rejected", async () => {
    vi.stubEnv("STORE_DRIVER", "mongo");
    await expect(import("@/lib/store")).rejects.toThrow(/Unknown STORE_DRIVER/);
  });
});
