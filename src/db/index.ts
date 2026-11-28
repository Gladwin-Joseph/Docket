import fs from "node:fs";
import path from "node:path";
import type { Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql/web";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { MIGRATIONS } from "./migrations";
import { SEED_CASES } from "./seed";
import { DEFAULT_OPTIONS } from "@/lib/fields";

export type DB = LibSQLDatabase<typeof schema>;

type Holder = { client: Client; db: DB; ready: Promise<void> };

const g = globalThis as unknown as { __docket?: Holder };

/**
 * Where the data lives:
 * - On your computer (no settings): the file data/docket.db in this folder.
 * - Online (Vercel): a Turso database. The Vercel Turso integration sets
 *   TURSO_DATABASE_URL and TURSO_AUTH_TOKEN; DATABASE_URL / DATABASE_AUTH_TOKEN also work.
 */
function resolveConnection(): { url: string; authToken?: string; remote: boolean } {
  const url = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL;
  const authToken = process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || undefined;
  if (url) return { url, authToken, remote: !url.startsWith("file:") };

  if (process.env.VERCEL) {
    throw new Error(
      "No database is set up for this deployment. Connect a Turso database in Vercel (Storage tab) " +
        "or set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, then redeploy.",
    );
  }
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  return { url: "file:" + path.join(dir, "docket.db").replace(/\\/g, "/"), remote: false };
}

async function openClient(): Promise<{ client: Client; remote: boolean }> {
  const { url, authToken, remote } = resolveConnection();
  if (remote) {
    // Pure JavaScript client over HTTPS: no native binary, so it runs on Vercel.
    const { createClient } = await import("@libsql/client/web");
    return { client: createClient({ url, authToken }), remote };
  }
  // Local file: uses the native SQLite engine.
  const { createClient } = await import("@libsql/client");
  return { client: createClient({ url }), remote };
}

async function migrate(client: Client) {
  await client.execute("CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  const res = await client.execute("SELECT version FROM _migrations");
  const done = new Set(res.rows.map((r) => Number(r.version)));
  for (const m of MIGRATIONS) {
    if (done.has(m.version)) continue;
    await client.executeMultiple(m.sql);
    await client.execute({
      sql: "INSERT OR IGNORE INTO _migrations (version, applied_at) VALUES (?, ?)",
      args: [m.version, new Date().toISOString()],
    });
  }
}

async function seed(db: DB) {
  const existing = await db.select().from(schema.settings);
  const keys = new Set(existing.map((s) => s.key));
  if (!keys.has("defaultReminderDays")) {
    await db.insert(schema.settings).values({ key: "defaultReminderDays", value: 7 }).onConflictDoNothing();
  }
  if (!keys.has("options")) {
    await db.insert(schema.settings).values({ key: "options", value: DEFAULT_OPTIONS }).onConflictDoNothing();
  }
  if (!keys.has("seeded")) {
    // Claim the seed first, so two servers starting at once can't both insert the rows.
    const claimed = await db.insert(schema.settings).values({ key: "seeded", value: true }).onConflictDoNothing().returning();
    if (claimed.length === 0) return;
    const now = new Date().toISOString();
    await db.insert(schema.cases).values(SEED_CASES.map((c) => ({ ...c, createdAt: now, updatedAt: now })));
    await db.insert(schema.activity).values({
      action: "imported",
      detail: `Loaded ${SEED_CASES.length} cases from your sample sheet`,
      at: now,
    });
  }
}

function create(): Holder {
  const holder = {} as Holder;
  holder.ready = (async () => {
    const { client, remote } = await openClient();
    holder.client = client;
    holder.db = drizzle(client, { schema });
    if (!remote) {
      await client.execute("PRAGMA journal_mode = WAL");
      await client.execute("PRAGMA foreign_keys = ON");
    }
    await migrate(client);
    await seed(holder.db);
  })();
  return holder;
}

/** Returns the database, creating and migrating it on first use. */
export async function getDb(): Promise<DB> {
  if (!g.__docket) g.__docket = create();
  try {
    await g.__docket.ready;
  } catch (e) {
    // Let the next request try again instead of keeping a broken connection.
    g.__docket = undefined;
    const msg = e instanceof Error ? e.message : String(e);
    if (process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL) {
      throw new Error(`Can't connect to the database (${msg}). Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel.`);
    }
    throw e;
  }
  return g.__docket.db;
}

export { schema };
