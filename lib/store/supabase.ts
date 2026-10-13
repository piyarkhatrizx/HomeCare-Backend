import { createPgStore, type Db } from "./postgres";
import type { Store } from "./types";

/**
 * Supabase adapter: a direct Postgres connection from the server (never from the browser).
 * SUPABASE_DB_URL is the "Connection string" from Supabase's Database settings; for hosting use the
 * pooled one (port 6543). It needs the service credentials, so it must only ever live in server env vars.
 * The connection opens on first use, so choosing this driver costs nothing until a query runs.
 */
export function createSupabaseStore(env: Record<string, string | undefined> = process.env): Store {
  const url = env.SUPABASE_DB_URL;
  if (!url) throw new Error("STORE_DRIVER=supabase needs SUPABASE_DB_URL (Supabase > Project settings > Database > Connection string).");

  let pool: Db | null = null;
  const db: Db = {
    async query(text, params) {
      if (!pool) {
        const { default: pg } = await import("pg");
        pool = new pg.Pool({ connectionString: url, max: Number(env.SUPABASE_DB_POOL_MAX ?? 5) });
      }
      return pool.query(text, params);
    },
  };
  return createPgStore(db);
}
