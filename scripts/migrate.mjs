import { readFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import { platform } from "../server/platform.mjs";
const { auth, db, postgres } = platform();
try {
  if (postgres) await db.query("CREATE SCHEMA IF NOT EXISTS insighthub");
  const migrations = await getMigrations(auth.options);
  await migrations.runMigrations();
  const ddl = await readFile(
    new URL("../server/schema.sql", import.meta.url),
    "utf8",
  );
  if (postgres) await db.query("BEGIN;" + ddl + "COMMIT;");
  else db.exec("BEGIN;" + ddl + "COMMIT;");
  console.log("InsightHub schema is ready.");
} finally {
  if (postgres) await db.end();
  else db.close();
}
