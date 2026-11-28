"use client";
import * as React from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Clock, RotateCcw, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "@/components/ui/dropdown";
import { toast } from "@/components/ui/toaster";
import { PageHeader, Panel } from "@/components/app/shell";
import { reminderAction, reminderSubtitle, reminderTitle } from "@/components/app/bell";
import { api, refreshAll, useMeta, useReminders } from "@/lib/client/api";
import type { ReminderItem, ReminderStatus } from "@/lib/reminders-types";
import { fmtDate, relativeDays } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";

const TABS: { id: ReminderStatus; label: string; empty: string }[] = [
  { id: "due", label: "Due now", empty: "Nothing is due. Reminders move here on the day they fire." },
  { id: "upcoming", label: "Upcoming", empty: "No upcoming reminders. Add next hearing dates to cases to schedule them." },
  { id: "snoozed", label: "Snoozed", empty: "No snoozed reminders." },
  { id: "dismissed", label: "Dismissed", empty: "No dismissed reminders." },
];

export function StandardReminderControl() {
  const { data: meta, mutate } = useMeta();
  const current = meta?.settings.defaultReminderDays ?? 7;
  const [edited, setDraft] = React.useState<string | null>(null);
  const draft = edited ?? String(current);
  const n = Number(draft);
  const valid = draft !== "" && Number.isInteger(n) && n >= 0 && n <= 365;

  async function save() {
    if (!valid) return;
    try {
      await api("/api/settings", "PUT", { defaultReminderDays: n });
      await mutate();
      await refreshAll();
      setDraft(null);
      toast.success(`Standard reminder is now ${plural(n, "day")} before each hearing`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-ink-2">Standard reminder</span>
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
        onKeyDown={(e) => e.key === "Enter" && save()}
        inputMode="numeric"
        aria-label="Days before hearing"
        className="h-8 w-14 rounded-lg border border-line-2 bg-surface px-2 text-center font-semibold tabular focus:border-focus focus:outline-none"
      />
      <span className="text-ink-2">days before each hearing</span>
      {valid && n !== current && (
        <Button size="sm" variant="primary" onClick={save}>
          Save
        </Button>
      )}
    </div>
  );
}

function Row({ r, onChange }: { r: ReminderItem; onChange: () => void }) {
  async function act(action: string, days?: number) {
    await reminderAction([r.key], action, days);
    onChange();
  }
  const overdue = r.kind === "overdue";
  return (
    <li
      className={cn("flex flex-wrap items-center gap-4 px-4 py-4 sm:px-5", r.status === "due" && !r.read && "bg-manila-soft/30")}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          overdue
            ? "bg-critical-soft text-critical"
            : r.status === "due"
              ? "bg-warning-soft text-warning"
              : "bg-surface-3 text-ink-3",
        )}
      >
        {overdue ? <TriangleAlert className="size-4" /> : <Clock className="size-4" />}
      </span>
      <Link
        href={`/cases/${r.caseId}`}
        onClick={() => r.status === "due" && !r.read && reminderAction([r.key], "read")}
        className="min-w-0 flex-1"
      >
        <p className={cn("text-sm", r.status === "due" && !r.read ? "font-semibold" : "font-medium")}>{reminderTitle(r)}</p>
        <p className="mt-0.5 truncate text-[13px] text-ink-3">{reminderSubtitle(r)}</p>
      </Link>
      <div className="w-44 text-[13px]">
        <p className="font-medium tabular">Hearing {fmtDate(r.hearingDate, "EEE d MMM")}</p>
        <p className="text-xs text-ink-3">
          {overdue
            ? "Needs the next date"
            : r.status === "upcoming"
              ? `Fires ${relativeDays(r.remindOn).toLowerCase()}`
              : r.status === "snoozed"
                ? `Snoozed until ${fmtDate(r.snoozedUntil)}`
                : `${r.daysBefore === 0 ? "On the day" : `${plural(r.daysBefore, "day")} before`}${r.isCustom ? ", custom" : ""}`}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {r.status === "due" && !r.read && (
          <Button size="icon-sm" variant="ghost" title="Mark read" onClick={() => act("read")}>
            <Check />
          </Button>
        )}
        {(r.status === "due" || r.status === "upcoming") && (
          <Dropdown>
            <DropdownTrigger asChild>
              <Button size="icon-sm" variant="ghost" title="Snooze">
                <Clock />
              </Button>
            </DropdownTrigger>
            <DropdownContent>
              {[1, 2, 3, 7].map((d) => (
                <DropdownItem key={d} onSelect={() => act("snooze", d)}>
                  Snooze {plural(d, "day")}
                </DropdownItem>
              ))}
            </DropdownContent>
          </Dropdown>
        )}
        {r.status === "dismissed" || r.status === "snoozed" ? (
          <Button size="sm" variant="ghost" onClick={() => act("restore")}>
            <RotateCcw /> Restore
          </Button>
        ) : (
          <Button size="icon-sm" variant="ghost" title="Dismiss" onClick={() => act("dismiss")}>
            <X />
          </Button>
        )}
      </div>
    </li>
  );
}

export function RemindersView() {
  const { data, mutate, isLoading } = useReminders();
  const [tab, setTab] = React.useState<ReminderStatus>("due");
  const all = data?.reminders ?? [];
  const list = all.filter((r) => r.status === tab);
  const unread = all.filter((r) => r.status === "due" && !r.read);

  return (
    <>
      <PageHeader
        title="Reminders"
        description="Each case with a next hearing date gets a reminder. Cases whose hearing date has passed ask for the next date."
        actions={
          unread.length > 0 && (
            <Button
              variant="secondary"
              onClick={() =>
                reminderAction(
                  unread.map((r) => r.key),
                  "read",
                ).then(() => mutate())
              }
            >
              <CheckCheck /> Mark all read
            </Button>
          )
        }
      />

      <Panel className="mb-5 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <StandardReminderControl />
        <p className="text-[13px] text-ink-3">Set different reminders for a single case on its page.</p>
      </Panel>

      <Panel className="overflow-hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2" role="tablist">
          {TABS.map((t) => {
            const n = all.filter((r) => r.status === t.id).length;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium",
                  tab === t.id ? "border-manila text-ink" : "border-transparent text-ink-3 hover:text-ink",
                )}
              >
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular",
                    tab === t.id ? "bg-ink text-canvas" : "bg-surface-3 text-ink-2",
                  )}
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-surface-3/60" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Bell className="mx-auto mb-3 size-6 text-ink-3" />
            <p className="text-sm text-ink-2">{TABS.find((t) => t.id === tab)!.empty}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <Row key={r.key} r={r} onChange={() => mutate()} />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
