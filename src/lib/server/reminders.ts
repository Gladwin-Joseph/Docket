import "server-only";
import { getDb, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import type { CaseRecord } from "@/lib/fields";
import { isClosed } from "@/lib/fields";
import { addDaysISO, todayISO } from "@/lib/dates";
import type { ReminderItem } from "@/lib/reminders-types";
import { caseLabel, getSettings, listCases } from "./cases";

export const OVERDUE = -1;

type StateRow = typeof schema.reminderStates.$inferSelect;

function stateKey(caseId: number, hearingDate: string, daysBefore: number) {
  return `${caseId}:${hearingDate}:${daysBefore}`;
}

export function computeReminders(
  cases: CaseRecord[],
  defaultDays: number,
  states: StateRow[],
  today = todayISO(),
): ReminderItem[] {
  const byKey = new Map(states.map((s) => [stateKey(s.caseId, s.hearingDate, s.daysBefore), s]));
  const out: ReminderItem[] = [];

  for (const c of cases) {
    if (!c.nextHearingDate || isClosed(c.caseStatus)) continue;
    const base = {
      caseId: c.id,
      caseLabel: caseLabel(c),
      customerName: c.customerName,
      court: c.consumerCourtNameArea,
      caseStatus: c.caseStatus,
      hearingDate: c.nextHearingDate,
    };

    if (c.nextHearingDate < today) {
      const s = byKey.get(stateKey(c.id, c.nextHearingDate, OVERDUE));
      const snoozed = s?.snoozedUntil && s.snoozedUntil > today;
      out.push({
        ...base,
        key: stateKey(c.id, c.nextHearingDate, OVERDUE),
        kind: "overdue",
        daysBefore: OVERDUE,
        remindOn: addDaysISO(c.nextHearingDate, 1),
        status: s?.dismissedAt ? "dismissed" : snoozed ? "snoozed" : "due",
        read: Boolean(s?.readAt),
        snoozedUntil: s?.snoozedUntil ?? null,
        isCustom: false,
      });
      continue;
    }

    const offsets = c.reminderDays ?? [defaultDays];
    for (const d of offsets) {
      const remindOn = addDaysISO(c.nextHearingDate, -d);
      const s = byKey.get(stateKey(c.id, c.nextHearingDate, d));
      const snoozed = s?.snoozedUntil && s.snoozedUntil > today;
      out.push({
        ...base,
        key: stateKey(c.id, c.nextHearingDate, d),
        kind: "reminder",
        daysBefore: d,
        remindOn,
        status: s?.dismissedAt ? "dismissed" : snoozed ? "snoozed" : remindOn <= today ? "due" : "upcoming",
        read: Boolean(s?.readAt),
        snoozedUntil: s?.snoozedUntil ?? null,
        isCustom: c.reminderDays !== null,
      });
    }
  }

  return out.sort((a, b) =>
    a.remindOn === b.remindOn ? a.hearingDate.localeCompare(b.hearingDate) : a.remindOn.localeCompare(b.remindOn),
  );
}

export async function getReminders(): Promise<ReminderItem[]> {
  const db = await getDb();
  const [cases, settings, states] = await Promise.all([listCases(), getSettings(), db.select().from(schema.reminderStates)]);
  return computeReminders(cases, settings.defaultReminderDays, states);
}

export type ReminderAction = "read" | "unread" | "dismiss" | "restore" | "snooze";

export async function applyReminderAction(keys: string[], action: ReminderAction, snoozeDays = 1): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  for (const key of keys) {
    const [caseIdS, hearingDate, daysS] = key.split(":");
    const caseId = Number(caseIdS);
    const daysBefore = Number(daysS);
    if (!Number.isFinite(caseId) || !hearingDate || !Number.isFinite(daysBefore)) continue;

    const where = and(
      eq(schema.reminderStates.caseId, caseId),
      eq(schema.reminderStates.hearingDate, hearingDate),
      eq(schema.reminderStates.daysBefore, daysBefore),
    );
    const existing = (await db.select().from(schema.reminderStates).where(where))[0];
    const patch: Partial<StateRow> = {};
    if (action === "read") patch.readAt = now;
    if (action === "unread") patch.readAt = null;
    if (action === "dismiss") {
      patch.dismissedAt = now;
      patch.readAt = existing?.readAt ?? now;
    }
    if (action === "restore") {
      patch.dismissedAt = null;
      patch.snoozedUntil = null;
    }
    if (action === "snooze") {
      patch.snoozedUntil = addDaysISO(todayISO(), Math.max(1, snoozeDays));
      patch.readAt = null;
    }

    if (existing) await db.update(schema.reminderStates).set(patch).where(where);
    else
      await db.insert(schema.reminderStates).values({
        caseId,
        hearingDate,
        daysBefore,
        readAt: patch.readAt ?? null,
        dismissedAt: patch.dismissedAt ?? null,
        snoozedUntil: patch.snoozedUntil ?? null,
      });
  }
}
