import fs from "node:fs";
import path from "node:path";
import { SCHEMA, TABLES, type Table } from "./schema";
import type { Row, Store, Where } from "./types";

export function parseCsv(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      record.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else field += char;
  }

  if (quoted) throw new Error("CSV ends inside a quoted field");
  if (field !== "" || record.length) {
    record.push(field);
    records.push(record);
  }
  return records;
}

const quote = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function serializeCsv(records: string[][]): string {
  return records.map((record) => record.map(quote).join(",")).join("\n") + "\n";
}

const isId = (value: string) => /^[1-9]\d*$/.test(value);

/**
 * CSV adapter. Reads the file on every call (a hand edit shows up on the next request) and
 * rewrites the whole file on every write.
 *
 * shortcut: one process only; all calls are serialized through an in-process queue, so two
 * processes writing the same files can still lose a write. Supabase is the upgrade.
 */
export function createCsvStore(dir: string): Store {
  fs.mkdirSync(dir, { recursive: true });
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(work: () => T): Promise<T> => {
    const run = queue.then(work, work);
    queue = run.catch(() => undefined);
    return run;
  };

  const file = (table: Table) => {
    if (!TABLES.includes(table)) throw new Error(`Unknown table: ${table}`);
    return path.join(dir, `${table}.csv`);
  };

  function load(table: Table): { columns: string[]; rows: Row[] } {
    const target = file(table);
    if (!fs.existsSync(target)) save(table, [...SCHEMA[table]], []);
    const [header = [], ...records] = parseCsv(fs.readFileSync(target, "utf8"));
    if (!header.includes("id")) throw new Error(`${table}.csv has no id column`);
    // A file written by an older build lacks newer columns: add them (blank) instead of failing.
    const missing = SCHEMA[table].filter((column) => !header.includes(column));
    const columns = [...header, ...missing];
    const rows = records.map(
      (record) => Object.fromEntries(columns.map((column, i) => [column, record[i] ?? ""])) as Row,
    );
    const seen = new Set<string>();
    for (const row of rows) {
      if (!isId(row.id)) throw new Error(`${table}.csv has a non-numeric id: "${row.id}"`);
      if (seen.has(row.id)) throw new Error(`${table}.csv has duplicate id ${row.id}`);
      seen.add(row.id);
    }
    if (missing.length) save(table, columns, rows);
    return { columns, rows };
  }

  function save(table: Table, columns: string[], rows: Row[]) {
    // Write-then-rename so a crash mid-write never leaves a truncated table.
    const target = file(table);
    const temp = `${target}.${process.pid}.tmp`;
    fs.writeFileSync(temp, serializeCsv([columns, ...rows.map((row) => columns.map((c) => row[c] ?? ""))]));
    fs.renameSync(temp, target);
  }

  function checkColumns(table: Table, columns: string[], values: Record<string, string>) {
    const unknown = Object.keys(values).filter((key) => !columns.includes(key));
    if (unknown.length) throw new Error(`${table} has no column(s): ${unknown.join(", ")}`);
  }

  const matches = (row: Row, where: Where) => Object.entries(where).every(([key, value]) => row[key] === value);

  return {
    selectAll: (table, where) =>
      serial(() => {
        const { rows } = load(table);
        return (where ? rows.filter((row) => matches(row, where)) : rows).map((row) => ({ ...row }));
      }),

    selectOne: (table, where) =>
      serial(() => {
        const row = load(table).rows.find((candidate) => matches(candidate, where));
        return row ? { ...row } : null;
      }),

    insert: (table, values) =>
      serial(() => {
        const { columns, rows } = load(table);
        checkColumns(table, columns, values);
        if (values.id !== undefined) {
          if (!isId(values.id)) throw new Error(`${table}: invalid id "${values.id}"`);
          if (rows.some((row) => row.id === values.id)) throw new Error(`${table}: id ${values.id} already exists`);
        }
        const nextId = values.id ?? String(rows.reduce((max, row) => Math.max(max, Number(row.id)), 0) + 1);
        const row = {
          ...Object.fromEntries(columns.map((column) => [column, values[column] ?? ""])),
          id: nextId,
        } as Row;
        save(table, columns, [...rows, row]);
        return { ...row };
      }),

    update: (table, id, patch) =>
      serial(() => {
        const { columns, rows } = load(table);
        checkColumns(table, columns, patch);
        const changes = { ...patch };
        delete changes.id; // a row keeps its identity
        let updated: Row | null = null;
        const next = rows.map((row) => {
          if (row.id !== String(id)) return row;
          updated = { ...row, ...changes };
          return updated;
        });
        if (updated) save(table, columns, next);
        return updated ? { ...(updated as Row) } : null;
      }),

    remove: (table, id) =>
      serial(() => {
        const { columns, rows } = load(table);
        const next = rows.filter((row) => row.id !== String(id));
        if (next.length === rows.length) return false;
        save(table, columns, next);
        return true;
      }),
  };
}
