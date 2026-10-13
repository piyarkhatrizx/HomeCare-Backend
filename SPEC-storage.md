# Spec: storage

## Objective
Every read and write in the app goes through one async interface. Today it is backed by CSV files in `data/`; later by Supabase (Postgres). Switching is one env var and one new adapter file, with no changes to any caller.

Why async now: Talon's `lib/store.ts` is synchronous (`fs.readFileSync`), and its callers rely on that (see the "no lock needed" comment in `lib/intake.ts`). Supabase calls are async, so the interface must be async from day one or the switch would touch every caller.

User: the developer (you) and every other module.

## Tech Stack
TypeScript, Node `fs` (CSV adapter), `@supabase/supabase-js` (added only when the Supabase adapter is built, not now), vitest.

## Interface (the contract)
```ts
export type Table =
  | "applicants" | "jobs" | "statuses" | "notes" | "call_logs"
  | "activity" | "job_fields" | "application_field_values";
export type Row = Record<string, string> & { id: string };

export interface Store {
  selectAll(table: Table): Promise<Row[]>;
  selectOne(table: Table, match: Record<string, string>): Promise<Row | null>;
  insert(table: Table, values: Record<string, string>): Promise<Row>;
  update(table: Table, id: string | number, patch: Record<string, string>): Promise<Row | null>;
  remove(table: Table, id: string | number): Promise<boolean>;
}
```
This mirrors Talon's existing helpers so the CSV engine is reused as-is, wrapped in `async`. Conventions carry over unchanged: all cells are strings, `""` is the only null, booleans are `"true"|"false"|""`, timestamps are ISO UTC, ids are positive integers unique per table, `insert` appends, `update` keeps position, ids in a patch are ignored.

Selection: `lib/store/index.ts` exports `store`, chosen by `STORE_DRIVER=csv|supabase` (default `csv`). Unknown value throws at startup.

## Commands
```
Dev:   npm run dev
Build: npm run build
Test:  npm test
Lint:  npm run lint
Seed:  npm run seed        # python3 scripts/seed.py, copied from Talon
```

## Project Structure
```
lib/store/types.ts       -> Store, Table, Row
lib/store/csv.ts         -> CSV adapter (Talon store.ts engine, wrapped async)
lib/store/supabase.ts    -> stub that throws "not implemented"; real adapter is a later task
lib/store/index.ts       -> picks adapter from STORE_DRIVER
lib/data.ts              -> typed accessors (listJobs, insertNote, ...), copied from Talon and made async
data/*.csv               -> local data (gitignored except a seed fixture)
test/store/              -> contract tests
```

## Code Style
```ts
// Callers never import fs or an adapter, only the store.
import { store } from "@/lib/store";

export async function listNotes(applicantId: number) {
  const rows = await store.selectAll("notes");
  return rows.filter((row) => row.applicant_id === String(applicantId)).map(toNote);
}
```
Matches Talon: typed mapping lives in `lib/data.ts`, the store only moves strings. No comments except the why.

## Testing Strategy
- One shared **contract test suite** (`test/store/contract.ts`) that takes any `Store` and checks: insert assigns next id, explicit id honored or rejected on collision, update keeps position and ignores id in patch, remove closes the gap, unknown column throws, CSV quoting round-trips (commas, quotes, newlines).
- Run it against the CSV adapter now (temp dir). The Supabase adapter must pass the same suite when built; that is its definition of done.
- Port Talon's existing `test/store.test.ts` and `test/data.test.ts`, updated for async.

## Boundaries
- Always: go through `store`; keep the string conventions; run the contract suite after touching an adapter.
- Ask first: adding `@supabase/supabase-js`, changing the Table list or CSV column sets, any schema change.
- Never: import `fs` outside `lib/store/csv.ts`; put business logic in an adapter; commit real applicant CSVs or Supabase keys; add a second source of truth.

## Success Criteria
1. `npm test` passes, including the contract suite on the CSV adapter.
2. All of `lib/data.ts` is async and nothing outside `lib/store/csv.ts` imports `fs`.
3. `STORE_DRIVER=supabase` fails with a clear "not implemented" error, not a crash deep in a caller.
4. Copied Talon pages needing data still build (`npm run build`) against the async layer.
5. Applicant data lives in a gitignored `data/` with a seed script producing demo rows.

## Decisions (resolved)
1. Race safety: in-process write mutex in the CSV adapter now; unique index on email and phone in Supabase later.
2. Supabase tables use the same snake_case names as the CSV headers.
3. Demo data: do not copy Talon's. `scripts/seed.py` is rewritten to generate a much smaller set (about 3 jobs, 12 applicants, a few notes and call logs).

## Supabase adapter (built in T22)
- `lib/store/postgres.ts` implements the same `Store` contract over a direct Postgres connection (`pg`, server only). It passes the shared contract suite against a real in-memory Postgres (PGlite) plus extra tests for unique indexes, id handling and SQL-injection safety. The whole app flow also runs on it (`test/store/app-on-postgres.test.ts`).
- `supabase/migrations/0001_init.sql` creates the tables (same names and columns as the CSV files; every column except `id` is text, `""` = empty), turns **row level security on** for every table (so Supabase's public API cannot read applicant data), and adds unique indexes on email, phone (last 10 digits), reply token and conversation id. `intake` retries once when an index refuses a duplicate.
- To switch: create a Supabase project, put its connection string in `.env.local` as `SUPABASE_DB_URL`, run `npm run db:migrate`, set `STORE_DRIVER=supabase`. Existing CSV data is not copied automatically.
- Decision: used `pg` instead of `@supabase/supabase-js`, because the app is server-only and a direct connection is simpler to test; the Supabase client library can still be added later for Supabase Auth.
