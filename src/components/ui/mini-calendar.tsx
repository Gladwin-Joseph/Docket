"use client";
import * as React from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { toISODate, todayISO } from "@/lib/dates";

export const WEEK_STARTS_ON = 1 as const; // Monday

export function MiniCalendar({
  value,
  onSelect,
  marks,
}: {
  value: string | null;
  onSelect: (iso: string) => void;
  marks?: Set<string>;
}) {
  const [month, setMonth] = React.useState(() => startOfMonth(value ? parseISO(value) : new Date()));
  const today = todayISO();
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: WEEK_STARTS_ON }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: WEEK_STARTS_ON }),
  });

  return (
    <div className="w-[264px] p-2">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, -1))}
          className="rounded-md p-1.5 text-ink-2 hover:bg-surface-3"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="flex items-center gap-1 text-sm font-semibold">
          {format(month, "MMMM")}
          <select
            aria-label="Year"
            value={month.getFullYear()}
            onChange={(e) => setMonth(new Date(Number(e.target.value), month.getMonth(), 1))}
            className="rounded-md bg-transparent px-1 font-semibold hover:bg-surface-3 focus:outline-none"
          >
            {Array.from({ length: 21 }, (_, i) => new Date().getFullYear() - 12 + i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, 1))}
          className="rounded-md p-1.5 text-ink-2 hover:bg-surface-3"
          aria-label="Next month"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-2xs text-ink-3">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {days.map((d) => {
          const iso = toISODate(d);
          const selected = iso === value;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelect(iso)}
              className={cn(
                "relative h-8 rounded-lg text-[13px] tabular transition-colors",
                !isSameMonth(d, month) && "text-ink-3/60",
                selected ? "bg-primary font-semibold text-primary-fg" : "hover:bg-surface-3",
                iso === today && !selected && "font-semibold text-manila-ink ring-1 ring-inset ring-manila",
              )}
            >
              {d.getDate()}
              {marks?.has(iso) && !selected && (
                <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-manila" />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between border-t border-line pt-2">
        <button
          type="button"
          onClick={() => onSelect(today)}
          className="rounded-md px-2 py-1 text-[13px] font-medium text-ink-2 hover:bg-surface-3 hover:text-ink"
        >
          Today
        </button>
        <span className="px-2 py-1 text-[13px] text-ink-3">{value ? format(parseISO(value), "d MMM yyyy") : ""}</span>
      </div>
    </div>
  );
}
