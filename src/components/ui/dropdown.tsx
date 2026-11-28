"use client";
import * as React from "react";
import { DropdownMenu as M } from "radix-ui";
import { cn } from "@/lib/utils";

export const Dropdown = M.Root;
export const DropdownTrigger = M.Trigger;

export function DropdownContent({ className, align = "end", sideOffset = 6, ...props }: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={sideOffset}
        className={cn("z-50 min-w-44 rounded-xl bg-surface p-1 shadow-overlay data-[state=open]:animate-in", className)}
        {...props}
      />
    </M.Portal>
  );
}

export function DropdownItem({ className, danger, ...props }: React.ComponentProps<typeof M.Item> & { danger?: boolean }) {
  return (
    <M.Item
      className={cn(
        "flex cursor-default select-none items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm outline-none [&_svg]:size-4",
        danger ? "text-critical data-[highlighted]:bg-critical-soft" : "text-ink data-[highlighted]:bg-surface-3",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownCheckboxItem({ className, children, ...props }: React.ComponentProps<typeof M.CheckboxItem>) {
  return (
    <M.CheckboxItem
      className={cn(
        "relative flex cursor-default select-none items-center gap-2 rounded-lg py-1.5 pl-8 pr-2.5 text-sm text-ink outline-none data-[highlighted]:bg-surface-3",
        className,
      )}
      onSelect={(e) => e.preventDefault()}
      {...props}
    >
      <span className="absolute left-2.5 flex size-4 items-center justify-center rounded border border-line-2 data-[state=checked]:border-primary data-[state=checked]:bg-primary">
        <M.ItemIndicator>
          <svg viewBox="0 0 12 12" className="size-3 text-primary-fg" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2.5 6.5l2.2 2.2 4.8-5" />
          </svg>
        </M.ItemIndicator>
      </span>
      {children}
    </M.CheckboxItem>
  );
}

export function DropdownSeparator() {
  return <M.Separator className="my-1 h-px bg-line" />;
}

export function DropdownLabel({ className, ...props }: React.ComponentProps<typeof M.Label>) {
  return <M.Label className={cn("px-2.5 py-1.5 text-xs font-medium text-ink-3", className)} {...props} />;
}
