// Applies the migrations in order, then optionally the seed.
// Usage: node --env-file=.env db/apply.mjs [--seed]
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const seedOnly = process.argv.includes("--seed-only");
const files = seedOnly
  ? ["db/seed/0001_seed.sql"]
  : [
      "db/migrations/0001_init.sql",
      "db/migrations/0002_qr_audit.sql",
      "db/migrations/0003_booking_constraints.sql",
      "db/migrations/0004_views.sql",
      ...(process.argv.includes("--seed") ? ["db/seed/0001_seed.sql"] : []),
    ];

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const client = new pg.Client({ connectionString: url });
await client.connect();
for (const f of files) {
  process.stdout.write(`applying ${f} ... `);
  await client.query(await readFile(join(root, f), "utf8"));
  console.log("ok");
}
await client.end();
