import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createCsvStore } from "@/lib/store/csv";
import { SCHEMA, TABLES } from "@/lib/store/schema";

describe("seed", () => {
  it("writes files whose headers match the schema and loads through the store", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "hcb-seed-"));
    fs.cpSync("scripts", path.join(root, "scripts"), { recursive: true });
    execFileSync("python3", [path.join(root, "scripts", "seed.py")]);
    const dir = path.join(root, "data");

    for (const table of TABLES) {
      expect(fs.readFileSync(path.join(dir, `${table}.csv`), "utf8").split("\n")[0]).toBe(SCHEMA[table].join(","));
    }
    const store = createCsvStore(dir);
    expect(await store.selectAll("applicants")).toHaveLength(12);
    expect(await store.selectAll("jobs")).toHaveLength(1);
    expect(await store.selectAll("statuses")).toHaveLength(0);
  });
});
