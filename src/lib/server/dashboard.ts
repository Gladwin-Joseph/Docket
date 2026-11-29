import "server-only";
import { format, parseISO, subMonths, startOfMonth } from "date-fns";
import { isClosed } from "@/lib/fields";
import { addDaysISO, todayISO, toISODate } from "@/lib/dates";
import { caseLabel, listCases, recentActivity } from "./cases";
import { getReminders } from "./reminders";

export interface CountItem {
  name: string;
  count: number;
}

function countBy(values: (string | null | undefined)[], blank = "Not set"): CountItem[] {
  const m = new Map<string, number>();
  for (const v of values) {
    const k = (v ?? "").toString().trim() || blank;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

function topN(items: CountItem[], n: number): CountItem[] {
  if (items.length <= n) return items;
  const head = items.slice(0, n);
  const rest = items.slice(n).reduce((s, x) => s + x.count, 0);
  return [...head, { name: "Other", count: rest }];
}

export async function getDashboard() {
  const today = todayISO();
  const weekEnd = addDaysISO(today, 7); // a hearing "in 7 days" counts, matching the standard reminder
  const [all, reminders, activity] = await Promise.all([listCases(), getReminders(), recentActivity(10)]);

  const open = all.filter((c) => !isClosed(c.caseStatus));
  const closed = all.filter((c) => isClosed(c.caseStatus));

  const thisWeek = open.filter((c) => c.nextHearingDate && c.nextHearingDate >= today && c.nextHearingDate <= weekEnd);
  const overdue = open.filter((c) => c.nextHearingDate && c.nextHearingDate < today);
  const awaitingDate = open.filter((c) => !c.nextHearingDate);

  const causeList = Array.from({ length: 14 }, (_, i) => {
    const date = addDaysISO(today, i);
    return {
      date,
      hearings: open
        .filter((c) => c.nextHearingDate === date)
        .map((c) => ({
          id: c.id,
          label: caseLabel(c),
          customer: c.customerName,
          court: c.consumerCourtNameArea,
          zsm: c.zsmName,
          rsm: c.rsmName,
        })),
    };
  });

  const upcoming = open
    .filter((c) => c.nextHearingDate && c.nextHearingDate >= today)
    .sort((a, b) => (a.nextHearingDate as string).localeCompare(b.nextHearingDate as string))
    .slice(0, 8)
    .map((c) => ({
      id: c.id,
      label: caseLabel(c),
      customer: c.customerName,
      court: c.consumerCourtNameArea,
      date: c.nextHearingDate as string,
      hearingStatus: c.hearingStatus,
      advocate: c.advocateName,
      zsm: c.zsmName,
    }));

  const overdueList = overdue
    .sort((a, b) => (a.nextHearingDate as string).localeCompare(b.nextHearingDate as string))
    .slice(0, 5)
    .map((c) => ({ id: c.id, label: caseLabel(c), customer: c.customerName, date: c.nextHearingDate as string }));

  // Notices received per month, last 12 months.
  const start = startOfMonth(subMonths(parseISO(today), 11));
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
    return { key: toISODate(d).slice(0, 7), label: format(d, "MMM"), full: format(d, "MMMM yyyy"), count: 0 };
  });
  const monthIdx = new Map(months.map((m, i) => [m.key, i]));
  for (const c of all) {
    if (!c.dateOfReceipt) continue;
    const i = monthIdx.get(c.dateOfReceipt.slice(0, 7));
    if (i !== undefined) months[i].count++;
  }

  const byYear = countBy(all.map((c) => (c.year != null ? String(c.year) : null)))
    .filter((x) => x.name !== "Not set")
    .sort((a, b) => a.name.localeCompare(b.name));

  const statusCounts = countBy(all.map((c) => c.caseStatus));

  return {
    today,
    totals: {
      total: all.length,
      open: open.length,
      closed: closed.length,
      thisWeek: thisWeek.length,
      overdue: overdue.length,
      awaitingDate: awaitingDate.length,
      remindersDue: reminders.filter((r) => r.status === "due" && !r.read).length,
      demo: all.filter((c) => c.isDemo).length,
    },
    statusCounts,
    causeList,
    upcoming,
    overdueList,
    byState: topN(countBy(all.map((c) => c.state)), 8),
    byNoticeType: countBy(all.map((c) => c.noticeType)),
    byYear,
    byZsm: topN(countBy(open.map((c) => c.zsmName)), 6),
    byAdvocate: topN(
      countBy(
        open.map((c) => c.advocateName),
        "No advocate yet",
      ),
      5,
    ),
    received: months.map(({ label, full, count }) => ({ label, full, count })),
    activity,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
