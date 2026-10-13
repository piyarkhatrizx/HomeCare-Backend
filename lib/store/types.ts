/** Every cell is a string. "" is the only null. See SPEC-storage.md for the encoding rules. */
export type Row = Record<string, string> & { id: string };
export type Where = Record<string, string>;

export interface Store {
  selectAll(table: Table, where?: Where): Promise<Row[]>;
  selectOne(table: Table, where: Where): Promise<Row | null>;
  insert(table: Table, values: Record<string, string>): Promise<Row>;
  update(table: Table, id: string | number, patch: Record<string, string>): Promise<Row | null>;
  remove(table: Table, id: string | number): Promise<boolean>;
}

import type { Table } from "./schema";
export type { Table };

/** A unique index refused the write (for example the same email or phone applying twice from two server processes). */
export class UniqueViolationError extends Error {
  constructor(
    public table: string,
    public constraint: string,
  ) {
    super(`${table}: duplicate value (${constraint})`);
  }
}
