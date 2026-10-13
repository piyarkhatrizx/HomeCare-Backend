// Applies supabase/migrations/*.sql to the database in SUPABASE_DB_URL. Safe to run again (every statement is "if not exists").
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("Set SUPABASE_DB_URL first (see .env.example).");
  process.exit(1);
}
const dir = path.join(import.meta.dirname, "..", "supabase", "migrations");
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await client.query(fs.readFileSync(path.join(dir, file), "utf8"));
    console.log("applied", file);
  }
} finally {
  await client.end();
}
