"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, Download, Gavel, Plus, TriangleAlert, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/app/shell";
import { CaseSheet } from "@/components/app/case-sheet";
import { ImportDialog } from "@/components/app/import-dialog";
import { ExportDialog } from "@/components/app/export-dialog";
import { useDashboard } from "@/lib/client/api";
import type { DashboardData, CountItem } from "@/lib/server/dashboard";
import { fmtDate, relativeDays } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";
import { capitalize } from "@/components/app/status";
import { handledBy } from "@/lib/labels";

const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)", "var(--series-6)"];

/** Open the cases table with a filter already applied. */
function useOpenFiltered() {
  const router = useRouter();
  return (patch: Record<string, unknown>) => {
    try {
      sessionStorage.setItem(
        "docket-filters-v1",
        JSON.stringify({
          q: "",
          status: [],
          state: [],
          noticeType: [],
          year: [],
          zsm: [],
          advocate: [],
          hearing: "all",
          ...patch,
        }),
      );
    } catch {}
    router.push("/cases");
  };
}

interface TipProps {
  active?: boolean;
  payload?: readonly { value?: unknown; payload?: unknown }[];
  label?: unknown;
  unit?: string;
}

function ChartTooltip({ active, payload, label, unit = "case" }: TipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const full = (p.payload as { full?: string })?.full;
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-overlay">
      <p className="font-medium text-ink">{full ?? String(label ?? "")}</p>
      <p className="mt-0.5 text-ink-2 tabular">{plural(Number(p.value), unit)}</p>
    </div>
  );
}

const axisTick = { fill: "var(--ink-3)", fontSize: 12 };

function ColumnChart({ data, xKey, unit }: { data: object[]; xKey: string; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -8 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey={xKey} tickLine={false} axisLine={{ stroke: "var(--axis)" }} tick={axisTick} interval={0} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} width={40} />
        <Tooltip
          cursor={{ fill: "var(--surface-3)", opacity: 0.6 }}
          content={(p) => (
            <ChartTooltip active={p.active} payload={p.payload as TipProps["payload"]} label={p.label} unit={unit} />
          )}
        />
        <Bar dataKey="count" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function RowBars({ data, onPick, unit = "case" }: { data: CountItem[]; onPick?: (name: string) => void; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  if (!data.length) return <p className="py-6 text-center text-sm text-ink-3">No data yet</p>;
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.name}>
          <button
            disabled={!onPick || d.name === "Other" || d.name === "Not set" || d.name === "No advocate yet"}
            onClick={() => onPick?.(d.name)}
            className="group grid w-full grid-cols-[minmax(0,9rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-left text-[13px] disabled:cursor-default"
            title={`${d.name}: ${plural(d.count, unit)}`}
          >
            <span className="truncate text-ink-2 group-enabled:group-hover:text-ink">{d.name}</span>
            <span className="h-2.5 overflow-hidden rounded-r-[4px] bg-transparent">
              <span
                className="block h-full rounded-r-[4px] bg-[var(--series-1)] transition-[filter] group-enabled:group-hover:brightness-110"
                style={{ width: `${(d.count / max) * 100}%` }}
              />
            </span>
            <span className="text-right font-medium tabular">{d.count}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function SegmentBar({ data, label }: { data: CountItem[]; label: string }) {
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const items = data.slice(0, 6);
  return (
    <div>
      <p className="mb-2 text-[13px] text-ink-2">{label}</p>
      <div
        className="flex h-3 gap-[2px] overflow-hidden rounded-[4px]"
        role="img"
        aria-label={items.map((d) => `${d.name} ${d.count}`).join(", ")}
      >
        {items.map((d, i) => (
          <span
            key={d.name}
            style={{ width: `${(d.count / total) * 100}%`, background: SERIES[i] }}
            title={`${d.name}: ${d.count}`}
          />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
        {items.map((d, i) => (
          <li key={d.name} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: SERIES[i] }} />
            <span className="text-ink-2">{d.name}</span>
            <span className="font-medium tabular">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CauseList({ days, today, onOpen }: { days: DashboardData["causeList"]; today: string; onOpen: (id: number) => void }) {
  const total = days.reduce((s, d) => s + d.hearings.length, 0);
  return (
    <div>
      <div className="folder-tab inline-flex h-9 items-center px-4 text-[13px] font-semibold">Cause list, next 14 days</div>
      <Panel className="overflow-hidden rounded-tl-none">
        <div className="scrollbar-thin overflow-x-auto">
          <div className="grid min-w-[760px] grid-cols-7">
            {days.map((d, i) => {
              const date = parseISO(d.date);
              const isToday = d.date === today;
              const weekend = date.getDay() === 0 || date.getDay() === 6;
              const within = i <= 7;
              return (
                <div
                  key={d.date}
                  className={cn(
                    "min-h-[128px] border-line px-2 pb-3 pt-3",
                    i % 7 !== 0 && "border-l",
                    i >= 7 && "border-t",
                    isToday && "bg-manila-soft/35",
                    weekend && !isToday && "bg-surface-2/60",
                  )}
                >
                  <div className="mb-2.5 flex items-baseline gap-1.5 px-1">
                    <span
                      className={cn(
                        "text-xl font-semibold leading-none tabular",
                        d.hearings.length === 0 && !isToday && "text-ink-3/70",
                      )}
                    >
                      {format(date, "d")}
                    </span>
                    <span className={cn("text-xs font-medium", isToday ? "text-manila-ink" : "text-ink-3")}>
                      {isToday ? "Today" : format(date, i === 0 || date.getDate() === 1 ? "EEE, MMM" : "EEE")}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {d.hearings.map((h) => (
                      <button
                        key={h.id}
                        onClick={() => onOpen(h.id)}
                        title={[h.label, h.customer, h.court, handledBy(h.zsm, h.rsm)].filter(Boolean).join(", ")}
                        className={cn(
                          "block w-full rounded-lg px-2.5 py-1.5 text-left text-xs leading-tight transition-colors",
                          within ? "bg-ink text-canvas hover:bg-primary-hover" : "bg-surface-3 text-ink hover:bg-line",
                        )}
                      >
                        <span className="block truncate font-semibold">{h.label}</span>
                        {h.customer && <span className="block truncate opacity-75">{h.customer}</span>}
                        {handledBy(h.zsm, h.rsm) && (
                          <span className="mt-1 block text-[11px] leading-snug opacity-75">
                            Handled by: {handledBy(h.zsm, h.rsm)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[13px] text-ink-2">
          <span>
            {total
              ? `${plural(total, "hearing")} listed. Dark tabs are within 7 days, when the standard reminder fires.`
              : "No hearings in the next two weeks."}
          </span>
          <Link href="/calendar" className="inline-flex items-center gap-1 font-medium text-ink hover:underline">
            Open calendar <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </Panel>
    </div>
  );
}

export function Dashboard() {
  const { data, error } = useDashboard();
  const openFiltered = useOpenFiltered();
  const [sheetCase, setSheetCase] = React.useState<number | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);

  if (error) return <p className="py-20 text-center text-critical">{error.message}</p>;
  if (!data)
    return (
      <div className="space-y-5">
        <div className="h-10 w-96 animate-pulse rounded-lg bg-surface-3/60" />
        <div className="h-60 animate-pulse rounded-2xl bg-surface-3/60" />
        <div className="h-28 animate-pulse rounded-2xl bg-surface-3/60" />
      </div>
    );

  const t = data.totals;
  const today = data.today;

  const stats: { label: string; value: number; tone?: string; onClick: () => void; note: string }[] = [
    {
      label: "Open cases",
      value: t.open,
      onClick: () =>
        openFiltered({ status: data.statusCounts.filter((s) => s.name.toUpperCase() !== "CLOSED").map((s) => s.name) }),
      note: `of ${t.total} in total`,
    },
    {
      label: "Hearings in 7 days",
      value: t.thisWeek,
      tone: t.thisWeek ? "text-warning" : undefined,
      onClick: () => openFiltered({ hearing: "week" }),
      note: "open cases",
    },
    {
      label: "Date passed",
      value: t.overdue,
      tone: t.overdue ? "text-critical" : undefined,
      onClick: () => openFiltered({ hearing: "overdue" }),
      note: "need a next date",
    },
    {
      label: "No hearing date",
      value: t.awaitingDate,
      onClick: () => openFiltered({ hearing: "none" }),
      note: "open, notice stage",
    },
    { label: "Closed", value: t.closed, onClick: () => openFiltered({ status: ["CLOSED"] }), note: "all time" },
  ];

  const headline =
    t.total === 0
      ? "Your register is empty. Add a case or import your Excel sheet to get started."
      : [
          t.thisWeek ? `${plural(t.thisWeek, "hearing")} in the next 7 days` : "No hearings in the next 7 days",
          t.overdue ? `${t.overdue} ${t.overdue === 1 ? "case needs" : "cases need"} a new hearing date` : null,
        ]
          .filter(Boolean)
          .join(", and ") + ".";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
        <div>
          <p className="text-sm text-ink-3">{format(parseISO(today), "EEEE, d MMMM yyyy")}</p>
          <h1 className="mt-1 max-w-3xl text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] sm:text-[32px]">
            {headline}
          </h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setImportOpen(true)}>
            <Upload /> Import
          </Button>
          <Button variant="secondary" onClick={() => setExportOpen(true)}>
            <Download /> Download Excel
          </Button>
          <Button asChild variant="primary">
            <Link href="/cases/new">
              <Plus /> Add case
            </Link>
          </Button>
        </div>
      </div>

      <CauseList days={data.causeList} today={today} onOpen={setSheetCase} />

      <Panel className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s, i) => (
          <button
            key={s.label}
            onClick={s.onClick}
            className={cn(
              "group px-5 py-4 text-left transition-colors hover:bg-surface-2",
              i > 0 && "border-l border-line",
              i >= 2 && "max-sm:border-t",
              i === 2 && "max-sm:border-l-0",
              i === 4 && "max-sm:border-l-0",
              i >= 3 && "sm:max-lg:border-t",
              i === 3 && "sm:max-lg:border-l-0",
              "first:rounded-l-2xl last:rounded-r-2xl",
            )}
          >
            <p className="text-[13px] text-ink-2">{s.label}</p>
            <p className={cn("mt-1 text-[28px] font-semibold leading-none tracking-tight tabular", s.tone)}>{s.value}</p>
            <p className="mt-1.5 text-xs text-ink-3">{s.note}</p>
          </button>
        ))}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold">Upcoming hearings</h2>
            <Link href="/calendar" className="text-[13px] font-medium text-ink-2 hover:text-ink">
              Calendar
            </Link>
          </div>
          {data.upcoming.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-3">
              No upcoming hearings. Add a next hearing date to an open case to see it here.
            </p>
          ) : (
            <ul className="-mx-2">
              {data.upcoming.map((h) => {
                const days = relativeDays(h.date, today);
                const soon = h.date <= data.causeList[7].date;
                return (
                  <li key={h.id}>
                    <button
                      onClick={() => setSheetCase(h.id)}
                      className="grid w-full grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2"
                    >
                      <span className="leading-tight">
                        <span className="block text-[13px] font-semibold tabular">{fmtDate(h.date, "d MMM")}</span>
                        <span className={cn("block text-xs", soon ? "text-warning" : "text-ink-3")}>{days}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">
                          {h.label}
                          {h.customer && <span className="font-normal text-ink-2">, {h.customer}</span>}
                          {h.zsm && <span className="font-normal text-ink-2">, ZSM Name: {h.zsm}</span>}
                        </span>
                        <span className="block truncate text-xs text-ink-3">
                          {[h.court, h.advocate].filter(Boolean).join(", ") || "Court not set"}
                        </span>
                      </span>
                      {h.hearingStatus && (
                        <span className="hidden rounded-full bg-surface-3 px-2 py-0.5 text-xs text-ink-2 sm:inline">
                          {h.hearingStatus}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-5">
          <Panel className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Needs attention</h2>
            {data.overdueList.length === 0 && t.awaitingDate === 0 ? (
              <p className="text-sm text-ink-3">Nothing needs attention. Every open case has an upcoming hearing date.</p>
            ) : (
              <ul className="space-y-2">
                {data.overdueList.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => setSheetCase(c.id)}
                      className="flex w-full items-center gap-3 rounded-xl bg-critical-soft/60 px-3 py-2.5 text-left hover:bg-critical-soft"
                    >
                      <TriangleAlert className="size-4 shrink-0 text-critical" />
                      <span className="min-w-0 flex-1 truncate text-sm">
                        <span className="font-semibold">{c.label}</span>
                        <span className="text-ink-2"> hearing was {fmtDate(c.date)}. Add the next date.</span>
                      </span>
                    </button>
                  </li>
                ))}
                {t.awaitingDate > 0 && (
                  <li>
                    <button
                      onClick={() => openFiltered({ hearing: "none" })}
                      className="flex w-full items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5 text-left hover:bg-surface-3"
                    >
                      <Gavel className="size-4 shrink-0 text-ink-3" />
                      <span className="text-sm text-ink-2">
                        <span className="font-semibold text-ink">{plural(t.awaitingDate, "open case")}</span>{" "}
                        {t.awaitingDate === 1 ? "has" : "have"} no hearing date yet
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            )}
          </Panel>

          <Panel className="space-y-5 p-5">
            <h2 className="text-sm font-semibold">Case mix</h2>
            <SegmentBar label="Status" data={data.statusCounts.map((x) => ({ ...x, name: capitalize(x.name) }))} />
            <SegmentBar label="Open cases" data={[{ name: "Open cases", count: t.open }]} />
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold">Notices received</h2>
          <p className="mb-3 text-xs text-ink-3">By date of receipt, last 12 months</p>
          <ColumnChart data={data.received} xKey="label" unit="notice" />
        </Panel>
        <Panel className="p-5">
          <h2 className="text-sm font-semibold">Cases by year</h2>
          <p className="mb-3 text-xs text-ink-3">From the Year column</p>
          {data.byYear.length ? (
            <ColumnChart data={data.byYear} xKey="name" />
          ) : (
            <p className="py-16 text-center text-sm text-ink-3">No years entered yet</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Cases by state</h2>
          <RowBars data={data.byState} onPick={(s) => openFiltered({ state: [s] })} />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Open cases by ZSM</h2>
          <RowBars data={data.byZsm} onPick={(s) => openFiltered({ zsm: [s] })} unit="open case" />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Open cases by advocate</h2>
          <RowBars data={data.byAdvocate} onPick={(s) => openFiltered({ advocate: [s] })} unit="open case" />
        </Panel>
      </div>

      <Panel className="p-5">
        <h2 className="mb-4 text-sm font-semibold">Recent activity</h2>
        {data.activity.length === 0 ? (
          <p className="text-sm text-ink-3">Changes to cases will show up here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.activity.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm">
                {a.caseId ? (
                  <Link href={`/cases/${a.caseId}`} className="font-semibold hover:underline">
                    {a.caseLabel}
                  </Link>
                ) : a.caseLabel ? (
                  <span className="font-semibold">{a.caseLabel}</span>
                ) : null}
                <span className="text-ink-2">{a.detail}</span>
                <span className="ml-auto text-xs text-ink-3">{formatDistanceToNow(parseISO(a.at), { addSuffix: true })}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <CaseSheet caseId={sheetCase} onClose={() => setSheetCase(null)} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </div>
  );
}
