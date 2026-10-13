import { SCHEMA, TABLES, type Table } from "./schema";
import { UniqueViolationError, type Row, type Store, type Where } from "./types";

/** The two things we need from a database connection. Both `pg.Pool` and PGlite (used in tests) fit. */
export interface Db {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>;
}

const isId = (value: string) => /^[1-9]\d*$/.test(value);
const UNIQUE_VIOLATION = "23505";

/**
 * Postgres adapter (Supabase is Postgres). Same contract as the CSV adapter: every cell is a string,
 * "" is the only null, rows come back oldest first. Table and column names are only ever taken from SCHEMA
 * (never from callers), so nothing user-supplied reaches the SQL text; values always go in as parameters.
 */
export function createPgStore(db: Db): Store {
  const columnsOf = (table: Table) => {
    if (!TABLES.includes(table)) throw new Error(`Unknown table: ${table}`);
    return SCHEMA[table] as readonly string[];
  };
  const ident = (name: string) => `"${name}"`;
  const tableName = (table: Table) => `public.${ident(table)}`;

  function checkColumns(table: Table, values: Record<string, string>) {
    const known = columnsOf(table);
    const unknown = Object.keys(values).filter((key) => !known.includes(key));
    if (unknown.length) throw new Error(`${table} has no column(s): ${unknown.join(", ")}`);
  }

  const toRow = (raw: Record<string, unknown>): Row =>
    Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, value === null || value === undefined ? "" : String(value)])) as Row;

  function whereClause(table: Table, where: Where | undefined, offset = 0) {
    const entries = Object.entries(where ?? {});
    checkColumns(table, where ?? {});
    return {
      sql: entries.length ? ` where ${entries.map(([key], i) => `${ident(key)}::text = $${offset + i + 1}`).join(" and ")}` : "",
      params: entries.map(([, value]) => value),
    };
  }

  async function run(table: Table, text: string, params: unknown[]) {
    try {
      return await db.query(text, params);
    } catch (error) {
      const e = error as { code?: string; constraint?: string };
      if (e.code === UNIQUE_VIOLATION) {
        if (e.constraint?.endsWith("_pkey")) throw new Error(`${table}: id already exists`);
        throw new UniqueViolationError(table, e.constraint ?? "unique");
      }
      throw error;
    }
  }

  return {
    async selectAll(table, where) {
      if (where && "id" in where && !isId(where.id)) return [];
      const w = whereClause(table, where);
      const { rows } = await run(table, `select * from ${tableName(table)}${w.sql} order by id`, w.params);
      return rows.map(toRow);
    },

    async selectOne(table, where) {
      if ("id" in where && !isId(where.id)) return null;
      const w = whereClause(table, where);
      const { rows } = await run(table, `select * from ${tableName(table)}${w.sql} order by id limit 1`, w.params);
      return rows[0] ? toRow(rows[0]) : null;
    },

    async insert(table, values) {
      checkColumns(table, values);
      if (values.id !== undefined && !isId(values.id)) throw new Error(`${table}: invalid id "${values.id}"`);
      const entries = Object.entries(values);
      const text = entries.length
        ? `insert into ${tableName(table)} (${entries.map(([k]) => ident(k)).join(", ")}) values (${entries.map((_, i) => `$${i + 1}`).join(", ")}) returning *`
        : `insert into ${tableName(table)} default values returning *`;
      const { rows } = await run(table, text, entries.map(([, v]) => v));
      if (values.id !== undefined) {
        // An explicit id does not advance the id counter, so move it past the highest id in use.
        await run(table, `select setval(pg_get_serial_sequence('public.${table}', 'id'), (select max(id) from ${tableName(table)}))`, []);
      }
      return toRow(rows[0]);
    },

    async update(table, id, patch) {
      checkColumns(table, patch);
      const key = String(id);
      if (!isId(key)) return null;
      const changes = Object.entries(patch).filter(([k]) => k !== "id"); // a row keeps its identity
      if (changes.length === 0) {
        const { rows } = await run(table, `select * from ${tableName(table)} where id = $1`, [key]);
        return rows[0] ? toRow(rows[0]) : null;
      }
      const set = changes.map(([k], i) => `${ident(k)} = $${i + 1}`).join(", ");
      const { rows } = await run(table, `update ${tableName(table)} set ${set} where id = $${changes.length + 1} returning *`, [...changes.map(([, v]) => v), key]);
      return rows[0] ? toRow(rows[0]) : null;
    },

    async remove(table, id) {
      const key = String(id);
      if (!isId(key)) return false;
      const { rows } = await run(table, `delete from ${tableName(table)} where id = $1 returning id`, [key]);
      return rows.length > 0;
    },
  };
}
