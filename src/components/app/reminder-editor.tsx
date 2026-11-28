"use client";
import * as React from "react";
import { Bell, Plus, X } from "lucide-react";
import { cn, plural } from "@/lib/utils";

const PRESETS = [1, 3, 7, 14, 30];

export function describeDays(days: number[]) {
  return days
    .slice()
    .sort((a, b) => b - a)
    .map((d) => (d === 0 ? "on the day" : `${plural(d, "day")} before`))
    .join(", ");
}

/**
 * Choose when reminders fire for one case: the default from Settings,
 * or your own list (for example 7 days and 1 day before).
 */
export function ReminderEditor({
  value,
  defaultDays,
  onChange,
  compact,
}: {
  value: number[] | null;
  defaultDays: number;
  onChange: (v: number[] | null) => void;
  compact?: boolean;
}) {
  const custom = value !== null;
  const [draft, setDraft] = React.useState("");
  const days = value ?? [defaultDays];

  function add(n: number) {
    if (!Number.isFinite(n) || n < 0 || n > 365) return;
    const next = Array.from(new Set([...(value ?? [defaultDays]), Math.trunc(n)])).sort((a, b) => b - a);
    onChange(next);
    setDraft("");
  }

  function remove(n: number) {
    const next = days.filter((d) => d !== n);
    onChange(next.length ? next : null);
  }

  return (
    <div className={cn("rounded-xl border border-line bg-surface-2 p-3", compact && "border-0 bg-transparent p-0")}>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Reminder timing">
        <button
          type="button"
          role="radio"
          aria-checked={!custom}
          onClick={() => onChange(null)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium",
            !custom ? "border-ink bg-ink text-canvas" : "border-line-2 bg-surface text-ink-2 hover:text-ink",
          )}
        >
          <Bell className="size-3.5" /> Standard: {plural(defaultDays, "day")} before
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={custom}
          onClick={() => !custom && onChange([defaultDays])}
          className={cn(
            "inline-flex h-8 items-center rounded-lg border px-3 text-[13px] font-medium",
            custom ? "border-ink bg-ink text-canvas" : "border-line-2 bg-surface text-ink-2 hover:text-ink",
          )}
        >
          Custom for this case
        </button>
      </div>

      {custom && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {days.map((d) => (
              <span
                key={d}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-manila-soft pl-3 pr-1 text-[13px] font-medium text-manila-ink"
              >
                {d === 0 ? "On the day" : `${plural(d, "day")} before`}
                <button
                  type="button"
                  onClick={() => remove(d)}
                  className="rounded-full p-0.5 hover:bg-manila/30"
                  aria-label={`Remove ${d} day reminder`}
                >
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-ink-3">Add</span>
            {PRESETS.filter((p) => !days.includes(p)).map((p) => (
              <button
                type="button"
                key={p}
                onClick={() => add(p)}
                className="h-7 rounded-full border border-dashed border-line-2 px-2.5 text-xs font-medium text-ink-2 hover:border-ink-3 hover:text-ink"
              >
                {plural(p, "day")}
              </button>
            ))}
            <span className="inline-flex items-center gap-1">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (draft) add(Number(draft));
                  }
                }}
                inputMode="numeric"
                placeholder="Days"
                aria-label="Days before the hearing"
                className="h-7 w-16 rounded-full border border-line-2 bg-surface px-2.5 text-xs tabular focus:border-focus focus:outline-none"
              />
              <button
                type="button"
                disabled={!draft}
                onClick={() => add(Number(draft))}
                className="rounded-full p-1 text-ink-2 hover:bg-surface-3 disabled:opacity-40"
                aria-label="Add reminder"
              >
                <Plus className="size-4" />
              </button>
            </span>
          </div>
        </div>
      )}
      <p className="mt-2 text-xs text-ink-3">
        Reminder {describeDays(days)} the next hearing, in the bell at the top of the page.
      </p>
    </div>
  );
}
