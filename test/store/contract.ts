import { describe, expect, it } from "vitest";
import type { Store } from "@/lib/store/types";

/** Any Store adapter must pass this suite. */
export function storeContract(name: string, make: () => Store) {
  describe(`${name} store contract`, () => {
    it("assigns ascending ids on insert", async () => {
      const store = make();
      const a = await store.insert("notes", { applicant_id: "1", body: "a" });
      const b = await store.insert("notes", { applicant_id: "1", body: "b" });
      expect([a.id, b.id]).toEqual(["1", "2"]);
    });

    it("honors a free explicit id and rejects a taken or invalid one", async () => {
      const store = make();
      await store.insert("notes", { id: "7", body: "x" });
      await expect(store.insert("notes", { id: "7", body: "y" })).rejects.toThrow(/already exists/);
      await expect(store.insert("notes", { id: "abc", body: "y" })).rejects.toThrow(/invalid id/);
    });

    it("rejects unknown columns", async () => {
      const store = make();
      await expect(store.insert("notes", { nope: "x" })).rejects.toThrow(/no column/);
    });

    it("update keeps position and ignores an id in the patch", async () => {
      const store = make();
      await store.insert("notes", { body: "a" });
      await store.insert("notes", { body: "b" });
      const updated = await store.update("notes", 1, { body: "A", id: "99" });
      expect(updated).toMatchObject({ id: "1", body: "A" });
      expect((await store.selectAll("notes")).map((r) => r.body)).toEqual(["A", "b"]);
      expect(await store.update("notes", 42, { body: "z" })).toBeNull();
    });

    it("selects by where and by one match", async () => {
      const store = make();
      await store.insert("notes", { applicant_id: "1", body: "a" });
      await store.insert("notes", { applicant_id: "2", body: "b" });
      expect(await store.selectAll("notes", { applicant_id: "2" })).toHaveLength(1);
      expect(await store.selectOne("notes", { body: "a" })).toMatchObject({ id: "1" });
      expect(await store.selectOne("notes", { body: "none" })).toBeNull();
    });

    it("remove closes the gap without moving other rows", async () => {
      const store = make();
      for (const body of ["a", "b", "c"]) await store.insert("notes", { body });
      expect(await store.remove("notes", 2)).toBe(true);
      expect(await store.remove("notes", 2)).toBe(false);
      expect((await store.selectAll("notes")).map((r) => r.id)).toEqual(["1", "3"]);
    });

    it("round-trips commas, quotes and newlines", async () => {
      const store = make();
      const body = 'He said "hi", then\nleft\r\nok';
      await store.insert("notes", { body });
      expect((await store.selectOne("notes", { id: "1" }))?.body).toBe(body);
    });

    it("20 concurrent inserts give unique ids and lose no rows", async () => {
      const store = make();
      await Promise.all(Array.from({ length: 20 }, (_, i) => store.insert("notes", { body: String(i) })));
      const rows = await store.selectAll("notes");
      expect(rows).toHaveLength(20);
      expect(new Set(rows.map((r) => r.id)).size).toBe(20);
    });
  });
}
