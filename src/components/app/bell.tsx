"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Check, CheckCheck, Clock, TriangleAlert, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { api, useReminders } from "@/lib/client/api";
import { toast } from "@/components/ui/toaster";
import type { ReminderItem } from "@/lib/reminders-types";
import { fmtDate, relativeDays } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";

export function reminderTitle(r: ReminderItem) {
  if (r.kind === "overdue") return `Hearing date passed for ${r.caseLabel}`;
  if (r.daysBefore === 0) return `${r.caseLabel} is in court today`;
  return `${r.caseLabel} hearing ${relativeDays(r.hearingDate).toLowerCase()}`;
}

export function reminderSubtitle(r: ReminderItem) {
  if (r.kind === "overdue") return `Was set for ${fmtDate(r.hearingDate)}. Add the next hearing date.`;
  return [r.customerName, r.court].filter(Boolean).join(", ") || fmtDate(r.hearingDate);
}

export async function reminderAction(keys: string[], action: string, days?: number) {
  await api("/api/reminders", "POST", { keys, action, days });
}

export function ReminderBell() {
  const router = useRouter();
  const { data, mutate } = useReminders();
  const [open, setOpen] = React.useState(false);
  const due = (data?.reminders ?? []).filter((r) => r.status === "due");
  const unread = due.filter((r) => !r.read);

  // One nudge per sign-in when something is due.
  React.useEffect(() => {
    if (!data) return;
    try {
      if (sessionStorage.getItem("docket-nudged")) return;
      sessionStorage.setItem("docket-nudged", "1");
    } catch {
      return;
    }
    if (unread.length) {
      toast(`${plural(unread.length, "reminder")} due`, {
        description: unread.slice(0, 2).map(reminderTitle).join("; "),
        action: { label: "View", onClick: () => setOpen(true) },
        duration: 8000,
      });
    }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(keys: string[], action: string, days?: number) {
    await reminderAction(keys, action, days);
    mutate();
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Reminders, ${unread.length} unread`} className="relative">
          {unread.length ? <BellRing /> : <Bell />}
          {unread.length > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[10px] font-semibold leading-none text-white tabular ring-2 ring-canvas dark:text-[#1a0b0a]">
              {unread.length > 99 ? "99+" : unread.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(400px,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Reminders</p>
            <p className="text-xs text-ink-3">
              {due.length ? `${unread.length} unread of ${due.length} due` : "Nothing due right now"}
            </p>
          </div>
          {unread.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                act(
                  unread.map((r) => r.key),
                  "read",
                )
              }
            >
              <CheckCheck /> Mark all read
            </Button>
          )}
        </div>
        <div className="scrollbar-thin max-h-[420px] overflow-y-auto">
          {due.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Bell className="mx-auto mb-3 size-6 text-ink-3" />
              <p className="text-sm font-medium">You’re all caught up</p>
              <p className="mt-1 text-xs text-ink-3">
                Reminders appear here 7 days before each hearing, or whenever you set them.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {due.map((r) => (
                <li key={r.key} className={cn("group relative flex gap-3 px-4 py-3", !r.read && "bg-manila-soft/40")}>
                  <span
                    className={cn(
                      "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                      r.kind === "overdue" ? "bg-critical-soft text-critical" : "bg-warning-soft text-warning",
                    )}
                  >
                    {r.kind === "overdue" ? <TriangleAlert className="size-4" /> : <Clock className="size-4" />}
                  </span>
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => {
                      act([r.key], "read");
                      setOpen(false);
                      router.push(`/cases/${r.caseId}`);
                    }}
                  >
                    <p className={cn("text-sm leading-snug", !r.read ? "font-semibold" : "font-medium text-ink-2")}>
                      {reminderTitle(r)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-3">{reminderSubtitle(r)}</p>
                    <p className="mt-1 text-xs text-ink-2 tabular">
                      {r.kind === "overdue" ? "Needs an update" : `Hearing ${fmtDate(r.hearingDate, "EEE d MMM")}`}
                    </p>
                  </button>
                  <div className="flex shrink-0 flex-col gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    {!r.read && (
                      <button
                        title="Mark read"
                        onClick={() => act([r.key], "read")}
                        className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink"
                      >
                        <Check className="size-4" />
                      </button>
                    )}
                    <button
                      title="Snooze 1 day"
                      onClick={() => act([r.key], "snooze", 1)}
                      className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink"
                    >
                      <Clock className="size-4" />
                    </button>
                    <button
                      title="Dismiss"
                      onClick={() => act([r.key], "dismiss")}
                      className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="border-t border-line p-2">
          <Link
            href="/reminders"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-center text-[13px] font-medium text-ink-2 hover:bg-surface-3 hover:text-ink"
          >
            See all reminders
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
