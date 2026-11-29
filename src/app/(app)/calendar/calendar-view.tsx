"use client";
import * as React from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { Bell, ChevronLeft, ChevronRight, Gavel, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PageHeader, Panel } from "@/components/app/shell";
import { CaseSheet } from "@/components/app/case-sheet";
import { hearingUrgency } from "@/components/app/status";
import { useCases, useReminders } from "@/lib/client/api";
import { caseLabelOf, handledBy } from "@/lib/labels";
import { isISODate, toISODate, todayISO, fmtDate } from "@/lib/dates";
import { isClosed } from "@/lib/fields";
import { WEEK_STARTS_ON } from "@/components/ui/mini-calendar";
import { cn, plural } from "@/lib/utils";

type View = "month" | "week" | "agenda";

interface CalEvent {
  id: string;
  date: string;
  kind: "hearing" | "past" | "reminder";
  caseId: number;
  label: string;
  customer: string | null;
  court: string | null;
  tone: "overdue" | "soon" | "later" | "closed" | "past" | "reminder";
  note?: string;
  handledBy?: string | null;
}

const TONE: Record<CalEvent["tone"], string> = {
  overdue: "bg-critical-soft text-critical before:bg-critical",
  soon: "bg-ink text-canvas before:bg-manila",
  later: "bg-pending-soft text-pending before:bg-pending",
  closed: "bg-closed-soft text-closed before:bg-closed",
  past: "bg-transparent text-ink-3 before:bg-line-2 border border-dashed border-line-2",
  reminder: "bg-transparent text-manila-ink border border-dashed border-manila/70 before:bg-manila",
};

function Chip({ e, onOpen }: { e: CalEvent; onOpen: (id: number) => void }) {
  const showDetails = e.kind !== "reminder";
  return (
    <button
      onClick={(ev) => {
        ev.stopPropagation();
        onOpen(e.caseId);
      }}
      title={[e.label, e.customer, e.handledBy ? `Handled by: ${e.handledBy}` : null, e.note].filter(Boolean).join(", ")}
      className={cn(
        "relative flex w-full items-start gap-1.5 overflow-hidden rounded-md py-1 pl-2.5 pr-1.5 text-left text-xs font-medium transition-[filter] hover:brightness-[0.97]",
        "before:absolute before:inset-y-1 before:left-1 before:w-[3px] before:rounded-full",
        TONE[e.tone],
      )}
    >
      {e.kind === "reminder" && <Bell className="mt-px size-3 shrink-0" />}
      {e.kind === "past" && <History className="mt-px size-3 shrink-0" />}
      <span className="min-w-0 flex-1 pl-0.5 leading-snug">
        <span className="block truncate">{e.label}</span>
        {showDetails && e.customer && <span className="block truncate font-normal opacity-80">{e.customer}</span>}
        {showDetails && e.handledBy && (
          <span className="block truncate text-[11px] font-normal opacity-80">Handled by: {e.handledBy}</span>
        )}
      </span>
    </button>
  );
}

export function CalendarView() {
  const { data: casesData } = useCases();
  const { data: remData } = useReminders();
  const [view, setView] = React.useState<View>("month");
  const [cursor, setCursor] = React.useState(() => new Date());
  const [showPast, setShowPast] = React.useState(false);
  const [showReminders, setShowReminders] = React.useState(true);
  const [showClosed, setShowClosed] = React.useState(false);
  const [openCase, setOpenCase] = React.useState<number | null>(null);
  const today = todayISO();

  const events = React.useMemo(() => {
    const list: CalEvent[] = [];
    for (const c of casesData?.cases ?? []) {
      const closed = isClosed(c.caseStatus);
      if (closed && !showClosed) continue;
      const label = caseLabelOf(c);
      const handler = handledBy(c.zsmName, c.rsmName);
      if (c.nextHearingDate) {
        const u = hearingUrgency(c.nextHearingDate, c.caseStatus);
        list.push({
          id: `h-${c.id}`,
          date: c.nextHearingDate,
          kind: "hearing",
          caseId: c.id,
          label,
          customer: c.customerName,
          court: c.consumerCourtNameArea,
          tone: u === "overdue" ? "overdue" : u === "soon" ? "soon" : u === "closed" ? "closed" : "later",
          note: u === "overdue" ? "date passed, needs update" : (c.hearingStatus ?? undefined),
          handledBy: handler,
        });
      }
      if (showPast)
        for (const d of c.prevHearingDates.filter(isISODate))
          list.push({
            id: `p-${c.id}-${d}`,
            date: d,
            kind: "past",
            caseId: c.id,
            label,
            customer: c.customerName,
            court: c.consumerCourtNameArea,
            tone: "past",
            note: "previous hearing",
            handledBy: handler,
          });
    }
    if (showReminders)
      for (const r of remData?.reminders ?? []) {
        if (r.kind !== "reminder" || r.status === "dismissed") continue;
        list.push({
          id: `r-${r.key}`,
          date: r.remindOn,
          kind: "reminder",
          caseId: r.caseId,
          label: r.caseLabel,
          customer: r.customerName,
          court: r.court,
          tone: "reminder",
          note: `reminder, hearing on ${fmtDate(r.hearingDate)}`,
        });
      }
    const order = { hearing: 0, reminder: 1, past: 2 };
    return list.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind]);
  }, [casesData, remData, showPast, showReminders, showClosed]);

  const byDate = React.useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [events]);

  function move(n: number) {
    setCursor((c) => (view === "month" ? addMonths(c, n) : view === "week" ? addWeeks(c, n) : addMonths(c, n)));
  }

  const title =
    view === "week"
      ? (() => {
          const s = startOfWeek(cursor, { weekStartsOn: WEEK_STARTS_ON });
          const e = endOfWeek(cursor, { weekStartsOn: WEEK_STARTS_ON });
          return isSameMonth(s, e)
            ? `${format(s, "d")}–${format(e, "d MMMM yyyy")}`
            : `${format(s, "d MMM")} – ${format(e, "d MMM yyyy")}`;
        })()
      : format(cursor, "MMMM yyyy");

  const monthHearings = events.filter((e) => e.kind === "hearing" && e.date.slice(0, 7) === toISODate(cursor).slice(0, 7)).length;

  return (
    <>
      <PageHeader
        title="Calendar"
        description={`${plural(monthHearings, "hearing")} in ${format(cursor, "MMMM")}. Click any entry to open the case.`}
      />

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-3 sm:p-4">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={() => move(-1)} aria-label="Previous">
              <ChevronLeft />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => move(1)} aria-label="Next">
              <ChevronRight />
            </Button>
          </div>
          <h2 className="min-w-44 text-lg font-semibold tracking-tight">{title}</h2>
          <Button variant="secondary" size="sm" onClick={() => setCursor(new Date())}>
            Today
          </Button>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-3 pr-2 text-[13px] text-ink-2">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showReminders}
                  onChange={(e) => setShowReminders(e.target.checked)}
                  className="accent-[var(--manila)]"
                />
                Reminders
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showPast}
                  onChange={(e) => setShowPast(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Past hearings
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showClosed}
                  onChange={(e) => setShowClosed(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Closed cases
              </label>
            </div>
            <div className="flex rounded-lg border border-line-2 p-0.5 text-[13px]" role="tablist" aria-label="Calendar view">
              {(["month", "week", "agenda"] as View[]).map((v) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={cn(
                    "h-7 rounded-md px-3 font-medium capitalize",
                    view === v ? "bg-ink text-canvas" : "text-ink-2 hover:text-ink",
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {view === "month" && <MonthGrid cursor={cursor} byDate={byDate} today={today} onOpen={setOpenCase} />}
        {view === "week" && <WeekGrid cursor={cursor} byDate={byDate} today={today} onOpen={setOpenCase} />}
        {view === "agenda" && <Agenda cursor={cursor} events={events} today={today} onOpen={setOpenCase} />}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-3 text-xs text-ink-2">
          {[
            ["bg-pending", "Hearing"],
            ["bg-ink", "Hearing within 7 days"],
            ["bg-critical", "Date passed, needs update"],
            ["bg-manila", "Reminder"],
            ...(showClosed ? [["bg-closed", "Closed case"]] : []),
            ...(showPast ? [["bg-line-2", "Previous hearing"]] : []),
          ].map(([c, l]) => (
            <span key={l} className="flex items-center gap-1.5">
              <span className={cn("h-3 w-[3px] rounded-full", c)} />
              {l}
            </span>
          ))}
        </div>
      </Panel>

      <CaseSheet caseId={openCase} onClose={() => setOpenCase(null)} />
    </>
  );
}

function DayNumber({ d, today, muted }: { d: Date; today: string; muted?: boolean }) {
  const iso = toISODate(d);
  return (
    <span
      className={cn(
        "flex size-7 items-center justify-center rounded-full text-[13px] tabular",
        iso === today ? "bg-manila font-semibold text-[#2a1d00]" : muted ? "text-ink-3/70" : "text-ink-2",
      )}
    >
      {d.getDate()}
    </span>
  );
}

function MonthGrid({
  cursor,
  byDate,
  today,
  onOpen,
}: {
  cursor: Date;
  byDate: Map<string, CalEvent[]>;
  today: string;
  onOpen: (id: number) => void;
}) {
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(cursor), { weekStartsOn: WEEK_STARTS_ON }),
    end: endOfWeek(endOfMonth(cursor), { weekStartsOn: WEEK_STARTS_ON }),
  });
  const MAX = 3;
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-7 border-b border-line bg-surface-2 text-xs font-medium text-ink-3">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="px-3 py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const iso = toISODate(d);
            const list = byDate.get(iso) ?? [];
            const inMonth = isSameMonth(d, cursor);
            const weekend = d.getDay() === 0 || d.getDay() === 6;
            return (
              <div
                key={iso}
                className={cn(
                  "min-h-[120px] border-b border-line p-1.5",
                  i % 7 !== 0 && "border-l",
                  !inMonth && "bg-surface-2/60",
                  weekend && inMonth && "bg-surface-2/30",
                )}
              >
                <div className="mb-1 flex items-center justify-between">
                  <DayNumber d={d} today={today} muted={!inMonth} />
                  {list.filter((e) => e.kind === "hearing").length > 1 && (
                    <span className="pr-1 text-2xs text-ink-3 tabular">
                      {list.filter((e) => e.kind === "hearing").length} hearings
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  {list.slice(0, MAX).map((e) => (
                    <Chip key={e.id} e={e} onOpen={onOpen} />
                  ))}
                  {list.length > MAX && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="w-full rounded-md px-2 py-0.5 text-left text-xs font-medium text-ink-2 hover:bg-surface-3">
                          {list.length - MAX} more
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-72 p-3">
                        <p className="mb-2 text-sm font-semibold">{format(d, "EEEE, d MMMM")}</p>
                        <div className="space-y-1">
                          {list.map((e) => (
                            <Chip key={e.id} e={e} onOpen={onOpen} />
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function WeekGrid({
  cursor,
  byDate,
  today,
  onOpen,
}: {
  cursor: Date;
  byDate: Map<string, CalEvent[]>;
  today: string;
  onOpen: (id: number) => void;
}) {
  const start = startOfWeek(cursor, { weekStartsOn: WEEK_STARTS_ON });
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <div className="grid min-w-[860px] grid-cols-7">
        {days.map((d, i) => {
          const iso = toISODate(d);
          const list = byDate.get(iso) ?? [];
          return (
            <div
              key={iso}
              className={cn("min-h-[420px] p-2", i > 0 && "border-l border-line", iso === today && "bg-manila-soft/25")}
            >
              <div className="mb-3 flex items-center gap-2 px-1">
                <DayNumber d={d} today={today} />
                <span className="text-xs font-medium text-ink-3">{format(d, "EEE")}</span>
              </div>
              <div className="space-y-2">
                {list.length === 0 && <p className="px-1 text-xs text-ink-3/70">Nothing listed</p>}
                {list.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => onOpen(e.caseId)}
                    className={cn(
                      "relative block w-full rounded-lg p-2.5 pl-3.5 text-left text-xs hover:brightness-[0.97]",
                      "before:absolute before:inset-y-2 before:left-1.5 before:w-[3px] before:rounded-full",
                      TONE[e.tone],
                    )}
                  >
                    <span className="flex items-center gap-1 font-semibold">
                      {e.kind === "reminder" && <Bell className="size-3" />}
                      {e.kind === "hearing" && <Gavel className="size-3" />}
                      {e.kind === "past" && <History className="size-3" />}
                      <span className="truncate">{e.label}</span>
                    </span>
                    {e.customer && <span className="mt-0.5 block truncate opacity-85">{e.customer}</span>}
                    {e.kind !== "reminder" && e.handledBy && (
                      <span className="mt-0.5 block text-[11px] leading-snug opacity-85">Handled by: {e.handledBy}</span>
                    )}
                    {e.court && e.kind !== "reminder" && <span className="mt-0.5 block truncate opacity-70">{e.court}</span>}
                    {e.note && <span className="mt-1 block truncate opacity-80">{e.note}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Agenda({
  cursor,
  events,
  today,
  onOpen,
}: {
  cursor: Date;
  events: CalEvent[];
  today: string;
  onOpen: (id: number) => void;
}) {
  const start = toISODate(startOfMonth(cursor));
  const end = toISODate(endOfMonth(addMonths(cursor, 1)));
  const inRange = events.filter((e) => e.date >= start && e.date <= end);
  const groups = new Map<string, CalEvent[]>();
  for (const e of inRange) groups.set(e.date, [...(groups.get(e.date) ?? []), e]);

  if (!inRange.length)
    return (
      <div className="px-6 py-16 text-center">
        <Gavel className="mx-auto mb-3 size-6 text-ink-3" />
        <p className="font-medium">Nothing listed for these two months</p>
        <p className="mt-1 text-sm text-ink-2">Hearings show up here once a case has a next hearing date.</p>
      </div>
    );

  return (
    <ol className="divide-y divide-line">
      {[...groups.entries()].map(([date, list]) => {
        const d = parseISO(date);
        return (
          <li
            key={date}
            className={cn(
              "grid gap-4 px-4 py-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:px-6",
              date === today && "bg-manila-soft/25",
            )}
          >
            <div>
              <p className={cn("text-sm font-semibold", date < today && "text-ink-3")}>{format(d, "EEE, d MMM")}</p>
              <p className="text-xs text-ink-3">{date === today ? "Today" : format(d, "yyyy")}</p>
            </div>
            <ul className="space-y-2">
              {list.map((e) => (
                <li key={e.id}>
                  <button
                    onClick={() => onOpen(e.caseId)}
                    className={cn(
                      "relative flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg py-2 pl-4 pr-3 text-left text-sm hover:brightness-[0.97]",
                      "before:absolute before:inset-y-2 before:left-1.5 before:w-[3px] before:rounded-full",
                      TONE[e.tone],
                    )}
                  >
                    <span className="flex items-center gap-1.5 font-semibold">
                      {e.kind === "reminder" ? (
                        <Bell className="size-3.5" />
                      ) : e.kind === "past" ? (
                        <History className="size-3.5" />
                      ) : (
                        <Gavel className="size-3.5" />
                      )}
                      {e.label}
                    </span>
                    {e.customer && <span className="opacity-85">{e.customer}</span>}
                    {e.court && e.kind !== "reminder" && <span className="opacity-70">{e.court}</span>}
                    {e.note && <span className="ml-auto text-xs opacity-80">{e.note}</span>}
                    {e.kind !== "reminder" && e.handledBy && (
                      <span className="basis-full text-xs opacity-85">Handled by: {e.handledBy}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
