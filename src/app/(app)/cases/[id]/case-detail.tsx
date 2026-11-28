"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow, parseISO } from "date-fns";
import {
  CalendarClock,
  ChevronLeft,
  Download,
  Ellipsis,
  Gavel,
  Pencil,
  Trash2,
  Clock,
  TriangleAlert,
  Check,
  X,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { useConfirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toaster";
import { Panel } from "@/components/app/shell";
import { StatusPill, hearingUrgency } from "@/components/app/status";
import { HearingDialog } from "@/components/app/hearing-dialog";
import { ReminderEditor, describeDays } from "@/components/app/reminder-editor";
import { reminderAction } from "@/components/app/bell";
import { NotFoundState } from "@/components/app/states";
import { api, downloadExport, refreshAll, useCase, useMeta } from "@/lib/client/api";
import { FIELD_BY_KEY, SECTIONS, SECTION_FIELD_ORDER, type CaseFieldKey, type CaseRecord } from "@/lib/fields";
import { fmtDate, isISODate, relativeDays, todayISO } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";

function Value({ c, k }: { c: CaseRecord; k: CaseFieldKey }) {
  const f = FIELD_BY_KEY[k];
  const v = c[k];
  if (v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0))
    return <span className="text-ink-3">–</span>;
  if (k === "caseStatus") return <StatusPill status={v as string} />;
  if (f.type === "date") return <span className="tabular">{fmtDate(v as string)}</span>;
  if (f.type === "dates")
    return (
      <span className="flex flex-wrap gap-1.5">
        {(v as string[]).map((d) => (
          <span key={d} className="rounded-full border border-line px-2 py-0.5 text-[13px] tabular">
            {isISODate(d) ? fmtDate(d) : d}
          </span>
        ))}
      </span>
    );
  return <span className="whitespace-pre-wrap break-words">{String(v)}</span>;
}

function isEmpty(c: CaseRecord, k: CaseFieldKey) {
  const v = c[k];
  return v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
}

function Timeline({ c }: { c: CaseRecord }) {
  const today = todayISO();
  const past = c.prevHearingDates.filter(isISODate).slice().reverse();
  const other = c.prevHearingDates.filter((d) => !isISODate(d));
  const u = hearingUrgency(c.nextHearingDate, c.caseStatus);
  return (
    <ol className="relative ml-1.5 border-l border-line pl-5">
      {c.nextHearingDate && (
        <li className="relative pb-5">
          <span
            className={cn(
              "absolute -left-[27px] top-0.5 flex size-3.5 items-center justify-center rounded-full ring-4 ring-surface",
              u === "overdue" ? "bg-critical" : u === "closed" ? "bg-ink-3" : "bg-manila",
            )}
          />
          <p className="text-[13px] font-semibold tabular">{fmtDate(c.nextHearingDate, "EEE, d MMM yyyy")}</p>
          <p className={cn("text-xs", u === "overdue" ? "text-critical" : "text-ink-3")}>
            {u === "overdue"
              ? "Date passed. Add the next date."
              : u === "closed"
                ? "Last listed hearing"
                : `Next hearing, ${relativeDays(c.nextHearingDate, today).toLowerCase()}`}
          </p>
          {c.hearingStatus && <p className="mt-1 text-xs text-ink-2">{c.hearingStatus}</p>}
        </li>
      )}
      {past.map((d) => (
        <li key={d} className="relative pb-4 last:pb-0">
          <span className="absolute -left-[25px] top-1 size-2.5 rounded-full border-2 border-line-2 bg-surface" />
          <p className="text-[13px] text-ink-2 tabular">{fmtDate(d, "EEE, d MMM yyyy")}</p>
        </li>
      ))}
      {other.map((d) => (
        <li key={d} className="relative pb-4 text-[13px] text-ink-2">
          <span className="absolute -left-[25px] top-1 size-2.5 rounded-full border-2 border-line-2 bg-surface" />
          {d}
        </li>
      ))}
      {!c.nextHearingDate && past.length === 0 && <li className="text-[13px] text-ink-3">No hearings recorded yet.</li>}
    </ol>
  );
}

export function CaseDetail({ id }: { id: number }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { data, error, isLoading, mutate } = useCase(id);
  const { data: meta } = useMeta();
  const [hearingOpen, setHearingOpen] = React.useState(false);
  const [hideEmpty, setHideEmpty] = React.useState(false);

  if (error) return <NotFoundState message={error.message} />;
  if (isLoading || !data)
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-2xl bg-surface-3/60" />
        <div className="h-96 animate-pulse rounded-2xl bg-surface-3/60" />
      </div>
    );

  const c = data.case;
  const title = c.caseNo ?? c.customerName ?? (c.sr != null ? `SR ${c.sr}` : "Untitled case");
  const u = hearingUrgency(c.nextHearingDate, c.caseStatus);
  const defaultDays = meta?.settings.defaultReminderDays ?? 7;

  async function remove() {
    const ok = await confirm({
      title: `Delete ${title}?`,
      description: "This removes the case, its hearing history and its reminders. Export it to Excel first if you want a copy.",
      confirmLabel: "Delete case",
      danger: true,
    });
    if (!ok) return;
    await api(`/api/cases/${id}`, "DELETE");
    toast.success("Case deleted");
    router.push("/cases");
    refreshAll();
  }

  async function setReminders(days: number[] | null) {
    await api(`/api/cases/${id}/reminders`, "PUT", { days });
    await refreshAll();
    toast.success(
      days ? `Reminders set: ${describeDays(days)}` : `Using the standard reminder (${plural(defaultDays, "day")} before)`,
    );
  }

  const facts: { label: string; value: React.ReactNode }[] = [
    {
      label: "Next hearing",
      value: c.nextHearingDate ? (
        <span className={cn(u === "overdue" ? "text-critical" : u === "soon" ? "text-warning" : "")}>
          {fmtDate(c.nextHearingDate)}
          {u !== "closed" && <span className="block text-xs font-normal text-ink-3">{relativeDays(c.nextHearingDate)}</span>}
        </span>
      ) : (
        <span className="text-ink-3">Not set</span>
      ),
    },
    { label: "Court", value: c.consumerCourtNameArea ?? <span className="text-ink-3">Not set</span> },
    { label: "Advocate", value: c.advocateName ?? <span className="text-ink-3">Not set</span> },
    {
      label: "ZSM / RSM",
      value: [c.zsmName, c.rsmName].filter(Boolean).join(" / ") || <span className="text-ink-3">Not set</span>,
    },
  ];

  return (
    <>
      <Link href="/cases" className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4" /> Cases
      </Link>

      {/* Case folder header */}
      <div className="mb-6">
        <div className="folder-tab inline-flex h-9 items-center gap-2 px-4 text-[13px] font-semibold">
          {c.sr != null ? `SR ${c.sr}` : "No SR"}
          {c.noticeType && <span className="font-medium opacity-70">{c.noticeType}</span>}
        </div>
        <Panel className="rounded-tl-none">
          <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
                <StatusPill status={c.caseStatus} />
                {c.isDemo && (
                  <span className="rounded-full border border-dashed border-line-2 px-2 py-0.5 text-xs text-ink-3">
                    Sample data
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[15px] text-ink-2">
                {c.customerName ?? "Customer not set"}
                {c.oppositeParties && <span className="text-ink-3"> vs {c.oppositeParties}</span>}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="manila" onClick={() => setHearingOpen(true)}>
                <Gavel /> Update hearing
              </Button>
              <Button asChild variant="secondary">
                <Link href={`/cases/${id}/edit`}>
                  <Pencil /> Edit
                </Link>
              </Button>
              <Dropdown>
                <DropdownTrigger asChild>
                  <Button variant="secondary" size="icon" aria-label="More actions">
                    <Ellipsis />
                  </Button>
                </DropdownTrigger>
                <DropdownContent>
                  <DropdownItem onSelect={() => downloadExport([id]).catch((e) => toast.error(e.message))}>
                    <Download /> Export to Excel
                  </DropdownItem>
                  <DropdownSeparator />
                  <DropdownItem danger onSelect={remove}>
                    <Trash2 /> Delete case
                  </DropdownItem>
                </DropdownContent>
              </Dropdown>
            </div>
          </div>
          <dl className="grid grid-cols-2 border-t border-line md:grid-cols-4">
            {facts.map((f, i) => (
              <div
                key={f.label}
                className={cn(
                  "px-5 py-4 sm:px-6",
                  i > 0 && "md:border-l",
                  i % 2 === 1 && "border-l md:border-l",
                  i >= 2 && "border-t md:border-t-0",
                  "border-line",
                )}
              >
                <dt className="text-xs text-ink-3">{f.label}</dt>
                <dd className="mt-1 text-sm font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* All fields */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Case file</h2>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
              <input
                type="checkbox"
                checked={hideEmpty}
                onChange={(e) => setHideEmpty(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              Hide empty fields
            </label>
          </div>
          <div className="columns-1 gap-4 lg:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
            {SECTIONS.map((s) => {
              const keys = SECTION_FIELD_ORDER[s.id].filter((k) => !hideEmpty || !isEmpty(c, k));
              if (!keys.length) return null;
              const filled = SECTION_FIELD_ORDER[s.id].filter((k) => !isEmpty(c, k)).length;
              return (
                <Panel key={s.id} className="p-5">
                  <div className="mb-3 flex items-baseline justify-between">
                    <h3 className="text-sm font-semibold">{s.title}</h3>
                    <span className="text-xs text-ink-3 tabular">
                      {filled}/{SECTION_FIELD_ORDER[s.id].length}
                    </span>
                  </div>
                  <dl className="space-y-3">
                    {keys.map((k) => (
                      <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 text-sm">
                        <dt className="text-ink-3">{FIELD_BY_KEY[k].label}</dt>
                        <dd className="min-w-0">
                          <Value c={c} k={k} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Panel>
              );
            })}
          </div>
        </div>

        {/* Side rail */}
        <div className="space-y-4">
          <Panel className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Hearings</h3>
              <span className="text-xs text-ink-3">
                {plural(c.prevHearingDates.length + (c.nextHearingDate ? 1 : 0), "date")}
              </span>
            </div>
            <Timeline c={c} />
            <Button variant="secondary" size="sm" className="mt-5 w-full" onClick={() => setHearingOpen(true)}>
              <CalendarClock /> {c.nextHearingDate ? "Set next hearing" : "Add hearing date"}
            </Button>
          </Panel>

          <Panel className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Reminders</h3>
            <ReminderEditor value={c.reminderDays} defaultDays={defaultDays} onChange={setReminders} compact />
            {data.reminders.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {data.reminders.map((r) => (
                  <li key={r.key} className="flex items-center gap-3 text-[13px]">
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full",
                        r.kind === "overdue"
                          ? "bg-critical-soft text-critical"
                          : r.status === "due"
                            ? "bg-warning-soft text-warning"
                            : "bg-surface-3 text-ink-3",
                      )}
                    >
                      {r.kind === "overdue" ? <TriangleAlert className="size-3.5" /> : <Clock className="size-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        {r.kind === "overdue"
                          ? "Hearing date passed"
                          : r.daysBefore === 0
                            ? "On the hearing day"
                            : `${plural(r.daysBefore, "day")} before`}
                      </span>
                      <span className="block text-xs text-ink-3">
                        {r.status === "dismissed"
                          ? "Dismissed"
                          : r.status === "snoozed"
                            ? `Snoozed until ${fmtDate(r.snoozedUntil)}`
                            : r.status === "due"
                              ? r.kind === "overdue"
                                ? "Showing in the bell now"
                                : `Due since ${fmtDate(r.remindOn)}`
                              : `Fires on ${fmtDate(r.remindOn)}`}
                      </span>
                    </span>
                    {r.status === "dismissed" || r.status === "snoozed" ? (
                      <button
                        title="Restore"
                        onClick={() =>
                          reminderAction([r.key], "restore")
                            .then(() => mutate())
                            .then(() => refreshAll())
                        }
                        className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink"
                      >
                        <RotateCcw className="size-4" />
                      </button>
                    ) : r.status === "due" ? (
                      <span className="flex">
                        {!r.read && (
                          <button
                            title="Mark read"
                            onClick={() => reminderAction([r.key], "read").then(() => refreshAll())}
                            className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink"
                          >
                            <Check className="size-4" />
                          </button>
                        )}
                        <button
                          title="Dismiss"
                          onClick={() => reminderAction([r.key], "dismiss").then(() => refreshAll())}
                          className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink"
                        >
                          <X className="size-4" />
                        </button>
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {!c.nextHearingDate && (
              <p className="mt-3 text-xs text-ink-3">Reminders start once the case has a next hearing date.</p>
            )}
          </Panel>

          <Panel className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Activity</h3>
            {data.activity.length === 0 ? (
              <p className="text-[13px] text-ink-3">No changes recorded yet.</p>
            ) : (
              <ul className="space-y-3">
                {data.activity.map((a) => (
                  <li key={a.id} className="text-[13px]">
                    <p className="text-ink">{a.detail}</p>
                    <p className="text-xs text-ink-3">{formatDistanceToNow(parseISO(a.at), { addSuffix: true })}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 border-t border-line pt-3 text-xs text-ink-3">
              Added {fmtDate(c.createdAt.slice(0, 10))}. Last changed{" "}
              {formatDistanceToNow(parseISO(c.updatedAt), { addSuffix: true })}.
            </p>
          </Panel>
        </div>
      </div>

      <HearingDialog c={c} open={hearingOpen} onOpenChange={setHearingOpen} />
    </>
  );
}
