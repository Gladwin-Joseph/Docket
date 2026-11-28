"use client";
import * as React from "react";
import { Command } from "cmdk";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "@/lib/utils";
import { fieldBase } from "./input";

interface ComboboxProps {
  value: string | null;
  onChange: (v: string | null) => void;
  options: string[];
  placeholder?: string;
  allowCreate?: boolean;
  id?: string;
  invalid?: boolean;
  className?: string;
}

/** Pick from a list or type a new value. */
export function Combobox({
  value,
  onChange,
  options,
  placeholder = "Select",
  allowCreate = true,
  id,
  invalid,
  className,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const all = React.useMemo(() => {
    const set = new Set(options.filter(Boolean));
    if (value) set.add(value);
    return [...set];
  }, [options, value]);
  const q = query.trim();
  const exact = all.some((o) => o.toLowerCase() === q.toLowerCase());

  function pick(v: string | null) {
    onChange(v);
    setOpen(false);
    setQuery("");
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("relative", className)}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            data-invalid={invalid || undefined}
            className={cn(
              fieldBase,
              "flex h-9 items-center justify-between gap-2 pr-8 text-left data-[invalid=true]:border-critical",
            )}
          >
            <span className={cn("truncate", !value && "text-ink-3")}>{value || placeholder}</span>
            {!value && <ChevronsUpDown className="absolute right-2.5 size-4 text-ink-3" />}
          </button>
        </PopoverTrigger>
        {value && (
          <button
            type="button"
            aria-label="Clear"
            onClick={() => onChange(null)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-56 p-0">
        <Command loop className="flex max-h-72 flex-col">
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder={allowCreate ? "Search or type a new value" : "Search"}
            className="h-10 w-full border-b border-line bg-transparent px-3 text-sm outline-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && allowCreate && q && !exact) {
                // Let cmdk handle Enter on a highlighted item; only create when nothing matches.
                const hasMatch = all.some((o) => o.toLowerCase().includes(q.toLowerCase()));
                if (!hasMatch) {
                  e.preventDefault();
                  pick(q);
                }
              }
            }}
          />
          <Command.List className="scrollbar-thin overflow-y-auto p-1">
            <Command.Empty className="px-3 py-2 text-sm text-ink-3">
              {allowCreate ? "Press Enter to add it" : "No matches"}
            </Command.Empty>
            {all.map((o) => (
              <Command.Item
                key={o}
                value={o}
                onSelect={() => pick(o)}
                className="flex cursor-default items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-ink data-[selected=true]:bg-surface-3"
              >
                <Check className={cn("size-4", value === o ? "opacity-100" : "opacity-0")} />
                <span className="truncate">{o}</span>
              </Command.Item>
            ))}
            {allowCreate && q && !exact && (
              <Command.Item
                value={`__create__${q}`}
                onSelect={() => pick(q)}
                className="flex cursor-default items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-ink data-[selected=true]:bg-surface-3"
              >
                <Plus className="size-4" />
                Use “{q}”
              </Command.Item>
            )}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Multi-select for filters. */
export function MultiSelect({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { value: string; count?: number }[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors",
            selected.length
              ? "border-ink bg-ink text-canvas dark:border-ink dark:bg-ink dark:text-canvas"
              : "border-dashed border-line-2 text-ink-2 hover:border-ink-3 hover:text-ink",
          )}
        >
          {label}
          {selected.length > 0 && (
            <span className="rounded bg-canvas/20 px-1 text-xs tabular">
              {selected.length === 1 ? selected[0] : selected.length}
            </span>
          )}
          <ChevronsUpDown className="size-3.5 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0">
        <Command loop className="flex max-h-80 flex-col">
          <Command.Input
            placeholder={`Filter ${label.toLowerCase()}`}
            className="h-10 w-full border-b border-line bg-transparent px-3 text-sm outline-none"
          />
          <Command.List className="scrollbar-thin overflow-y-auto p-1">
            <Command.Empty className="px-3 py-2 text-sm text-ink-3">No matches</Command.Empty>
            {options.map((o) => (
              <Command.Item
                key={o.value}
                value={o.value}
                onSelect={() => toggle(o.value)}
                className="flex cursor-default items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-ink data-[selected=true]:bg-surface-3"
              >
                <span
                  className={cn(
                    "flex size-4 items-center justify-center rounded-[5px] border",
                    selected.includes(o.value) ? "border-primary bg-primary text-primary-fg" : "border-line-2",
                  )}
                >
                  {selected.includes(o.value) && <Check className="size-3" />}
                </span>
                <span className="flex-1 truncate">{o.value}</span>
                {o.count !== undefined && <span className="text-xs text-ink-3 tabular">{o.count}</span>}
              </Command.Item>
            ))}
          </Command.List>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="border-t border-line px-3 py-2 text-left text-[13px] text-ink-2 hover:text-ink"
            >
              Clear filter
            </button>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
