import { beforeEach, describe, expect, it, vi } from "vitest";
import { freshProject } from "../helpers";

beforeEach(() => {
  vi.unstubAllEnvs();
  freshProject();
  vi.stubEnv("AGENT_API_KEY", "secret-key");
});

async function load() {
  const data = await import("@/lib/data");
  const { GET } = await import("@/app/api/leads/route");
  const add = async (n: number, reply: "YES" | "NO" | null, over: { phone?: string | null; archived?: boolean } = {}) => {
    const a = await data.insertApplicant({ firstName: `P${n}`, lastName: "T", email: `p${n}@x.com`, phone: over.phone === undefined ? `330555010${n}` : over.phone, message: "private", source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    await data.patchApplicant(a.id, { replyType: reply, archivedAt: over.archived ? new Date() : undefined });
  };
  const get = (auth?: string) => GET(new Request("http://x/api/leads", { headers: auth ? { authorization: auth } : {} }));
  return { add, get };
}

describe("GET /api/leads", () => {
  it("401 without a key, with a wrong key, or when no key is configured", async () => {
    const { get } = await load();
    expect((await get()).status).toBe(401);
    expect((await get("Bearer nope")).status).toBe(401);
    expect((await get("secret-key")).status).toBe(401);
    vi.stubEnv("AGENT_API_KEY", "");
    expect((await get("Bearer ")).status).toBe(401);
  });

  it("returns only Yes-repliers who can be dialed, with only the fields the agent needs", async () => {
    const { add, get } = await load();
    await add(1, "YES");
    await add(2, "NO");
    await add(3, null);
    await add(4, "YES", { phone: null });
    await add(5, "YES", { archived: true });
    await add(6, "YES", { phone: "12345" });
    const res = await get("Bearer secret-key");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ leads: [{ id: 1, firstName: "P1", lastName: "T", phone: "+13305550101" }] });
  });
});
