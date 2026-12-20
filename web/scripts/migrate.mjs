// Spielt die Datenbank-Migrationen im Produktions-Container ein (PostgreSQL über DATABASE_URL).
// Lokal übernimmt das src/db/migrate.ts (mit PGlite).
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL fehlt.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url });
try {
  await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  console.log("Datenbank ist auf dem neuesten Stand.");
} catch (err) {
  console.error("Migration fehlgeschlagen:", err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
