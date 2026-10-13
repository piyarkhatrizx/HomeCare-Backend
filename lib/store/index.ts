import path from "node:path";
import { createCsvStore } from "./csv";
import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";

function pick(): Store {
  const driver = process.env.STORE_DRIVER ?? "csv";
  if (driver === "csv") return createCsvStore(path.join(process.cwd(), "data"));
  if (driver === "supabase") return createSupabaseStore();
  throw new Error(`Unknown STORE_DRIVER "${driver}". Use csv or supabase.`);
}

export const store: Store = pick();
export type { Row, Store, Table } from "./types";
