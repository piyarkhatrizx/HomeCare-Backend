import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPgStore } from "@/lib/store/postgres";
import { SCHEMA, TABLES } from "@/lib/store/schema";
import { UniqueViolationError } from "@/lib/store/types";
import { freshProject } from "../helpers";
import { storeContract } from "./contract";

const MIGRATION = fs.readFileSync("supabase/migrations/0001_init.sql", "utf8");

/** A real Postgres (WASM build) with the real migration applied. */
async function freshDb() {
  const db = new PGlite();
  await db.exec(MIGRATION);
  return db;
}

// The contract builds a store synchronously, so the database is created lazily behind it.
function lazyStore() {
  const ready = freshDb();
  return createPgStore({ query: async (text, params) => (await ready).query(text, params as unknown[]) as never });
}

storeContract("postgres (PGlite)", lazyStore);

describe("migration", () => {
  it("creates exactly the tables and columns lib/store/schema.ts lists", async () => {
    const db = await freshDb();
    const { rows } = await db.query<{ table_name: string; column_name: string }>(
      "select table_name, column_name from information_schema.columns where table_schema = 'public' order by table_name, ordinal_position",
    );
    const actual: Record<string, string[]> = {};
    for (const r of rows) (actual[r.table_name] ??= []).push(r.column_name);
    expect(Object.keys(actual).sort()).toEqual([...TABLES].sort());
    for (const t of TABLES) expect(actual[t].sort()).toEqual([...SCHEMA[t]].sort());
  });

  it("turns row level security on for every table, so Supabase's public API cannot read applicant data", async () => {
    const db = await freshDb();
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    expect(rows).toHaveLength(TABLES.length);
    expect(rows.every((r) => r.relrowsecurity)).toBe(true);
  });

  it("can be applied twice", async () => {
    const db = await freshDb();
    await expect(db.exec(MIGRATION)).resolves.not.toThrow();
  });
});

describe("postgres adapter", () => {
  const make = async () => {
    const db = await freshDb();
    return createPgStore({ query: (text, params) => db.query(text, params as unknown[]) as never });
  };

  it("a second insert of the same email, in any capitalization, is refused by the database", async () => {
    const store = await make();
    await store.insert("applicants", { email: "ada@example.com" });
    await expect(store.insert("applicants", { email: "ADA@Example.com" })).rejects.toBeInstanceOf(UniqueViolationError);
  });

  it("the same phone in different formats is refused, but blank emails and phones are fine many times", async () => {
    const store = await make();
    await store.insert("applicants", { phone: "(330) 555-0101" });
    await expect(store.insert("applicants", { phone: "+1 330.555.0101" })).rejects.toBeInstanceOf(UniqueViolationError);
    await store.insert("applicants", { first_name: "A" });
    await store.insert("applicants", { first_name: "B" });
    await store.insert("applicants", { phone: "12345" });
    await store.insert("applicants", { phone: "12345" }); // too short to dedupe on: same rule as the app
    expect(await store.selectAll("applicants")).toHaveLength(5);
  });

  it("reply tokens and robot-call conversation ids are unique", async () => {
    const store = await make();
    await store.insert("applicants", { follow_up_token: "t1" });
    await expect(store.insert("applicants", { follow_up_token: "t1" })).rejects.toBeInstanceOf(UniqueViolationError);
    await store.insert("call_logs", { conversation_id: "c1" });
    await expect(store.insert("call_logs", { conversation_id: "c1" })).rejects.toBeInstanceOf(UniqueViolationError);
  });

  it("an explicit id does not leave the id counter behind", async () => {
    const store = await make();
    await store.insert("notes", { id: "50", body: "seeded" });
    expect((await store.insert("notes", { body: "next" })).id).toBe("51");
  });

  it("an id that is not a positive integer finds nothing and cannot be injected", async () => {
    const store = await make();
    await store.insert("notes", { body: "a" });
    expect(await store.selectOne("notes", { id: "1; drop table notes" })).toBeNull();
    expect(await store.selectAll("notes", { id: "abc" })).toEqual([]);
    expect(await store.update("notes", "1 or 1=1", { body: "x" })).toBeNull();
    expect(await store.remove("notes", "1 or 1=1")).toBe(false);
    expect(await store.selectAll("notes")).toHaveLength(1);
  });

  it("values go in as parameters: quotes and SQL in a value are stored as plain text", async () => {
    const store = await make();
    const body = "'); drop table notes; --";
    await store.insert("notes", { body });
    expect((await store.selectOne("notes", { body }))?.body).toBe(body);
  });

  it("an unknown table or column never reaches the database", async () => {
    const store = await make();
    await expect(store.selectAll("nope" as never)).rejects.toThrow(/Unknown table/);
    await expect(store.selectAll("notes", { "body; drop table notes": "x" })).rejects.toThrow(/no column/);
    await expect(store.update("notes", 1, { "x = 1; --": "x" })).rejects.toThrow(/no column/);
  });

  it("an update with nothing to change returns the row, and an unknown id returns null", async () => {
    const store = await make();
    await store.insert("notes", { body: "a" });
    expect(await store.update("notes", 1, { id: "9" })).toMatchObject({ id: "1", body: "a" });
    expect(await store.update("notes", 9, { body: "x" })).toBeNull();
  });
});

describe("intake when the database refuses a duplicate", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    freshProject();
  });

  it("retries once and treats the person as a repeat applicant", async () => {
    const data = await import("@/lib/data");
    await data.insertJob({ title: "J", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: null });
    const existing = await data.insertApplicant({ firstName: "Ada", lastName: "L", email: "ada@x.com", phone: "3305550101", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });

    // Simulate losing the race: the first lookup does not see Ada yet, so intake tries to insert her again.
    const real = data.listApplicants;
    let calls = 0;
    vi.spyOn(data, "listApplicants").mockImplementation(async () => (calls++ === 0 ? [] : real()));
    // Same module graph as intake (freshProject reset it), so its instanceof check recognizes this error.
    const { UniqueViolationError: Refused } = await import("@/lib/store/types");
    vi.spyOn(data, "insertApplicant").mockImplementationOnce(async () => {
      throw new Refused("applicants", "applicants_email_key");
    });

    const { intakeApplicant } = await import("@/lib/intake");
    const result = await intakeApplicant({ firstName: "Ada", lastName: "L", email: "ada@x.com", phone: "3305550101", source: "INDEED" });
    expect(result).toMatchObject({ applicantId: existing.id, isNew: false });
    expect((await real())).toHaveLength(1);
  });
});
