import "server-only";
import { and, desc, eq, inArray, max } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { CaseRow } from "@/db/schema";
import {
  CASE_FIELD_KEYS,
  FIELDS,
  type CaseFieldKey,
  type CaseRecord,
  type CaseValues,
  type OptionKey,
  DEFAULT_OPTIONS,
} from "@/lib/fields";
import { isISODate, parseDateList, parseFlexibleDate, sortDateList, fmtDate } from "@/lib/dates";

export class ValidationError extends Error {
  constructor(public errors: Record<string, string>) {
    super("Some fields need fixing");
  }
}

export function rowToRecord(r: CaseRow): CaseRecord {
  return {
    ...(r as unknown as CaseRecord),
    prevHearingDates: Array.isArray(r.prevHearingDates) ? r.prevHearingDates : [],
    reminderDays: Array.isArray(r.reminderDays) && r.reminderDays.length ? r.reminderDays : null,
    isDemo: Boolean(r.isDemo),
  };
}

export function caseLabel(c: Pick<CaseRecord, "caseNo" | "sr" | "customerName">): string {
  if (c.caseNo) return c.caseNo;
  if (c.sr != null) return `SR ${c.sr}`;
  return c.customerName ?? "Untitled case";
}

/** Clean and validate values coming from the form or an import. */
export function sanitizeValues(
  input: Record<string, unknown>,
  { strict = true }: { strict?: boolean } = {},
): { values: Partial<CaseValues>; errors: Record<string, string> } {
  const values: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const f of FIELDS) {
    if (!(f.key in input)) continue;
    const raw = input[f.key];

    if (f.type === "number") {
      if (raw === null || raw === undefined || raw === "") {
        values[f.key] = null;
        continue;
      }
      const n = Number(String(raw).trim());
      if (!Number.isFinite(n)) {
        if (strict) errors[f.key] = `${f.label} must be a number`;
        values[f.key] = null;
      } else values[f.key] = Math.trunc(n);
      continue;
    }

    if (f.type === "date") {
      if (raw === null || raw === undefined || raw === "") {
        values[f.key] = null;
        continue;
      }
      const iso = isISODate(raw) ? (raw as string) : parseFlexibleDate(raw);
      if (!iso) {
        if (strict) errors[f.key] = `Enter ${f.label.toLowerCase()} as DD/MM/YYYY`;
        values[f.key] = null;
      } else values[f.key] = iso;
      continue;
    }

    if (f.type === "dates") {
      const list = Array.isArray(raw) ? raw.map(String) : parseDateList(raw);
      values[f.key] = sortDateList(Array.from(new Set(list.map((x) => x.trim()).filter(Boolean))));
      continue;
    }

    if (raw === null || raw === undefined) {
      values[f.key] = null;
      continue;
    }
    const s = (raw instanceof Date ? fmtDate(parseFlexibleDate(raw)) : String(raw)).replace(/\s+$/, "");
    values[f.key] = s.trim() === "" ? null : s.trim();
  }

  return { values: values as Partial<CaseValues>, errors };
}

function sanitizeReminderDays(raw: unknown): number[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  const days = Array.from(
    new Set(raw.map((x) => Math.trunc(Number(x))).filter((n) => Number.isFinite(n) && n >= 0 && n <= 365)),
  ).sort((a, b) => b - a);
  return days.length ? days : null;
}

async function log(action: string, caseId: number | null, label: string | null, detail: string) {
  const db = await getDb();
  await db.insert(schema.activity).values({
    action,
    caseId,
    caseLabel: label,
    detail,
    at: new Date().toISOString(),
  });
}

export async function listCases(): Promise<CaseRecord[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.cases).orderBy(desc(schema.cases.sr), desc(schema.cases.id));
  return rows.map(rowToRecord);
}

export async function getCase(id: number): Promise<CaseRecord | null> {
  const db = await getDb();
  const rows = await db.select().from(schema.cases).where(eq(schema.cases.id, id));
  return rows[0] ? rowToRecord(rows[0]) : null;
}

export async function nextSr(): Promise<number> {
  const db = await getDb();
  const r = await db.select({ m: max(schema.cases.sr) }).from(schema.cases);
  return (r[0]?.m ?? 0) + 1;
}

export async function createCase(input: Record<string, unknown>): Promise<CaseRecord> {
  const { values, errors } = sanitizeValues(input);
  if (Object.keys(errors).length) throw new ValidationError(errors);
  const db = await getDb();
  const now = new Date().toISOString();
  const [row] = await db
    .insert(schema.cases)
    .values({
      ...(values as Record<string, unknown>),
      prevHearingDates: values.prevHearingDates ?? [],
      reminderDays: sanitizeReminderDays(input.reminderDays),
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  const rec = rowToRecord(row);
  await log("created", rec.id, caseLabel(rec), "Case added");
  return rec;
}

function describeChanges(before: CaseRecord, after: Partial<CaseValues>): string {
  const changed = (Object.keys(after) as CaseFieldKey[]).filter(
    (k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null),
  );
  if (!changed.length) return "No field changes";
  const labels = changed.map((k) => FIELDS.find((f) => f.key === k)!.label.toLowerCase());
  return labels.length > 3
    ? `Updated ${labels.slice(0, 3).join(", ")} and ${labels.length - 3} more`
    : `Updated ${labels.join(", ")}`;
}

export async function updateCase(id: number, input: Record<string, unknown>): Promise<CaseRecord | null> {
  const existing = await getCase(id);
  if (!existing) return null;
  const { values, errors } = sanitizeValues(input);
  if (Object.keys(errors).length) throw new ValidationError(errors);
  const db = await getDb();
  const patch: Record<string, unknown> = { ...values, updatedAt: new Date().toISOString() };
  if ("reminderDays" in input) patch.reminderDays = sanitizeReminderDays(input.reminderDays);
  const [row] = await db.update(schema.cases).set(patch).where(eq(schema.cases.id, id)).returning();
  const rec = rowToRecord(row);
  await log("updated", id, caseLabel(rec), describeChanges(existing, values));
  return rec;
}

export async function deleteCases(ids: number[]): Promise<number> {
  if (!ids.length) return 0;
  const db = await getDb();
  const labels: string[] = [];
  // Work in chunks, so even deleting the whole register stays fast and within SQLite's limits.
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    const rows = await db.select().from(schema.cases).where(inArray(schema.cases.id, chunk));
    labels.push(...rows.map((r) => caseLabel(rowToRecord(r))));
    await db.delete(schema.cases).where(inArray(schema.cases.id, chunk));
    await db.delete(schema.reminderStates).where(inArray(schema.reminderStates.caseId, chunk));
    // Keep their activity lines, but stop them linking to cases that no longer exist.
    await db.update(schema.activity).set({ caseId: null }).where(inArray(schema.activity.caseId, chunk));
  }
  if (labels.length <= 10) for (const label of labels) await log("deleted", null, label, "Case deleted");
  else await log("deleted", null, null, `Deleted ${labels.length} cases`);
  return labels.length;
}

/**
 * Move a case to its next hearing: the current next hearing date is added to
 * "Prev hg dates" and the new date becomes the next hearing.
 */
export async function recordHearing(
  id: number,
  input: { nextHearingDate?: unknown; hearingStatus?: unknown; hearingRemarks?: unknown; keepPrevious?: boolean },
): Promise<CaseRecord | null> {
  const existing = await getCase(id);
  if (!existing) return null;
  const next = input.nextHearingDate ? parseFlexibleDate(input.nextHearingDate) : null;
  if (input.nextHearingDate && !next) throw new ValidationError({ nextHearingDate: "Enter the date as DD/MM/YYYY" });

  const prev = [...existing.prevHearingDates];
  if (input.keepPrevious !== false && existing.nextHearingDate && existing.nextHearingDate !== next) {
    if (!prev.includes(existing.nextHearingDate)) prev.push(existing.nextHearingDate);
  }

  const db = await getDb();
  const patch: Record<string, unknown> = {
    nextHearingDate: next,
    prevHearingDates: sortDateList(prev),
    updatedAt: new Date().toISOString(),
  };
  if (input.hearingStatus !== undefined) patch.hearingStatus = String(input.hearingStatus || "").trim() || null;
  if (input.hearingRemarks !== undefined) patch.hearingRemarks = String(input.hearingRemarks || "").trim() || null;

  const [row] = await db.update(schema.cases).set(patch).where(eq(schema.cases.id, id)).returning();
  const rec = rowToRecord(row);
  await log(
    "hearing",
    id,
    caseLabel(rec),
    next
      ? `Next hearing set to ${fmtDate(next)}${existing.nextHearingDate ? ` (was ${fmtDate(existing.nextHearingDate)})` : ""}`
      : "Next hearing date cleared",
  );
  return rec;
}

export async function setCaseReminderDays(id: number, days: unknown): Promise<CaseRecord | null> {
  const existing = await getCase(id);
  if (!existing) return null;
  const db = await getDb();
  const value = sanitizeReminderDays(days);
  const [row] = await db
    .update(schema.cases)
    .set({ reminderDays: value, updatedAt: new Date().toISOString() })
    .where(eq(schema.cases.id, id))
    .returning();
  const rec = rowToRecord(row);
  await log(
    "reminders",
    id,
    caseLabel(rec),
    value
      ? `Reminders set to ${value.map((d) => `${d} day${d === 1 ? "" : "s"}`).join(" and ")} before`
      : "Reminders reset to the default",
  );
  return rec;
}

/* ---------------- Settings ---------------- */

export interface AppSettings {
  defaultReminderDays: number;
  options: Record<OptionKey, string[]>;
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const rows = await db.select().from(schema.settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const options = { ...DEFAULT_OPTIONS, ...((map.get("options") as Record<OptionKey, string[]>) ?? {}) };
  return {
    defaultReminderDays: Number(map.get("defaultReminderDays") ?? 7),
    options,
  };
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const db = await getDb();
  if (patch.defaultReminderDays !== undefined) {
    const n = Math.trunc(Number(patch.defaultReminderDays));
    if (!Number.isFinite(n) || n < 0 || n > 365) throw new ValidationError({ defaultReminderDays: "Pick 0 to 365 days" });
    await db
      .insert(schema.settings)
      .values({ key: "defaultReminderDays", value: n })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: n } });
    await log("reminders", null, null, `Default reminder changed to ${n} day${n === 1 ? "" : "s"} before`);
  }
  if (patch.options) {
    const clean = Object.fromEntries(
      Object.entries(patch.options).map(([k, v]) => [
        k,
        Array.from(new Set((v ?? []).map((s) => String(s).trim()).filter(Boolean))),
      ]),
    );
    const current = await getSettings();
    const merged = { ...current.options, ...clean };
    await db
      .insert(schema.settings)
      .values({ key: "options", value: merged })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: merged } });
  }
  return getSettings();
}

/* ---------------- Activity ---------------- */

export async function recentActivity(limit = 12) {
  const db = await getDb();
  return db.select().from(schema.activity).orderBy(desc(schema.activity.at), desc(schema.activity.id)).limit(limit);
}

export async function caseActivity(caseId: number, limit = 30) {
  const db = await getDb();
  return db
    .select()
    .from(schema.activity)
    .where(eq(schema.activity.caseId, caseId))
    .orderBy(desc(schema.activity.at), desc(schema.activity.id))
    .limit(limit);
}

/* ---------------- Demo data ---------------- */

export async function addDemoCases() {
  const { generateDemoCases } = await import("@/db/demo");
  const db = await getDb();
  const start = Math.max(await nextSr(), 1000);
  const now = new Date().toISOString();
  const rows = generateDemoCases(start).map((c) => ({ ...c, createdAt: now, updatedAt: now }));
  await db.insert(schema.cases).values(rows);
  await log("imported", null, null, `Added ${rows.length} sample cases`);
  return rows.length;
}

export async function removeDemoCases() {
  const db = await getDb();
  const rows = await db.select({ id: schema.cases.id }).from(schema.cases).where(eq(schema.cases.isDemo, true));
  const ids = rows.map((r) => r.id);
  if (ids.length) {
    await db.delete(schema.reminderStates).where(inArray(schema.reminderStates.caseId, ids));
    await db.delete(schema.cases).where(and(eq(schema.cases.isDemo, true)));
    await db.delete(schema.activity).where(inArray(schema.activity.caseId, ids));
    await log("deleted", null, null, `Removed ${ids.length} sample cases`);
  }
  return ids.length;
}

export const ALL_KEYS = CASE_FIELD_KEYS;
