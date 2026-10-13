import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createCsvStore, parseCsv, serializeCsv } from "@/lib/store/csv";
import { storeContract } from "./contract";

storeContract("csv", () => createCsvStore(fs.mkdtempSync(path.join(os.tmpdir(), "hcb-store-"))));

describe("csv helpers", () => {
  it("round-trips", () => {
    const records = [["a", "b,c", 'd"e', "f\ng"]];
    expect(parseCsv(serializeCsv(records))).toEqual(records);
  });

  it("creates missing tables with the schema header", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hcb-store-"));
    await createCsvStore(dir).selectAll("applicants");
    expect(fs.readFileSync(path.join(dir, "applicants.csv"), "utf8").split("\n")[0]).toContain("first_name");
  });

  it("throws on a duplicate id in the file", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hcb-store-"));
    fs.writeFileSync(path.join(dir, "notes.csv"), "id,body\n1,a\n1,b\n");
    await expect(createCsvStore(dir).selectAll("notes")).rejects.toThrow(/duplicate id/);
  });
});
