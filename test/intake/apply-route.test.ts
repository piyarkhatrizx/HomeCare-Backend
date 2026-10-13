import { beforeEach, describe, expect, it, vi } from "vitest";
import { freshProject } from "../helpers";

const valid = { firstName: "Ada", lastName: "Lovelace", email: "ada@example.com", phone: "3305550101" };

async function load(withJob = true) {
  const data = await import("@/lib/data");
  if (withJob) await data.insertJob({ title: "Caregiver", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
  const { POST } = await import("@/app/api/apply/route");
  const post = (body: unknown) => POST(new Request("http://x/api/apply", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
  return { data, post };
}

beforeEach(() => {
  freshProject();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/apply", () => {
  it("201 and stores the applicant with a parsed source", async () => {
    const { data, post } = await load();
    const res = await post({ ...valid, source: "indeed" });
    expect(res.status).toBe(201);
    expect((await data.listApplicants())[0].source).toBe("INDEED");
  });

  it("unknown or owner-only sources fall back to APPLY_FORM", async () => {
    const { data, post } = await load();
    await post({ ...valid, source: "MANUAL" });
    expect((await data.listApplicants())[0].source).toBe("APPLY_FORM");
  });

  it("400 with field-level errors", async () => {
    const { post } = await load();
    const res = await post({ ...valid, firstName: "", email: "nope", phone: "123" });
    expect(res.status).toBe(400);
    const { errors } = await res.json();
    expect(Object.keys(errors).sort()).toEqual(["email", "firstName", "phone"]);
  });

  it("400 on a message over 1000 characters", async () => {
    const { post } = await load();
    expect((await post({ ...valid, message: "x".repeat(1001) })).status).toBe(400);
  });

  it("400 on invalid JSON", async () => {
    const { post } = await load();
    expect((await post("{nope")).status).toBe(400);
  });

  it("a repeat looks identical to a first submit (no applicant enumeration)", async () => {
    const { post } = await load();
    const first = await (await post(valid)).json();
    const second = await post(valid);
    expect(second.status).toBe(201);
    expect(await second.json()).toEqual(first);
  });

  it("500 with a generic message when no job exists", async () => {
    const { post } = await load(false);
    const res = await post(valid);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Unable to submit application" });
  });
});
