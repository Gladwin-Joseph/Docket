"use client";
import * as React from "react";
import { CalendarDays } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { MiniCalendar } from "./mini-calendar";
import { fieldBase } from "./input";
import { cn } from "@/lib/utils";
import { fmtDMY, parseFlexibleDate } from "@/lib/dates";

/** Type a date as DD/MM/YYYY or pick it from the calendar. Value is ISO (YYYY-MM-DD). */
export function DateField({
  value,
  onChange,
  id,
  invalid,
  placeholder = "DD/MM/YYYY",
}: {
  value: string | null;
  onChange: (iso: string | null) => void;
  id?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = React.useState(value ? fmtDMY(value) : "");
  const [bad, setBad] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  const [prevValue, setPrevValue] = React.useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setText(value ? fmtDMY(value) : "");
    setBad(false);
  }

  function commit() {
    const t = text.trim();
    if (!t) {
      setBad(false);
      if (value !== null) onChange(null);
      return;
    }
    const iso = parseFlexibleDate(t);
    if (iso) {
      setBad(false);
      setText(fmtDMY(iso));
      if (iso !== value) onChange(iso);
    } else setBad(true);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="relative">
        <input
          id={id}
          value={text}
          inputMode="numeric"
          placeholder={placeholder}
          aria-invalid={invalid || bad || undefined}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          }}
          className={cn(fieldBase, "h-9 pr-10 tabular")}
        />
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Open calendar"
            className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-3 hover:bg-surface-3 hover:text-ink"
          >
            <CalendarDays className="size-4" />
          </button>
        </PopoverTrigger>
      </div>
      {bad && <p className="mt-1 text-xs text-critical">Use DD/MM/YYYY, for example 13/07/2026</p>}
      <PopoverContent align="end" className="p-0">
        <MiniCalendar
          value={value}
          onSelect={(iso) => {
            onChange(iso);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
