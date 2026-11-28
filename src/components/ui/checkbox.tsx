"use client";
import * as React from "react";
import { Checkbox as C } from "radix-ui";
import { cn } from "@/lib/utils";

export function Checkbox({ className, ...props }: React.ComponentProps<typeof C.Root>) {
  return (
    <C.Root
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-[5px] border border-line-2 bg-surface transition-colors",
        "hover:border-ink-3 data-[state=checked]:border-primary data-[state=checked]:bg-primary",
        "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary",
        className,
      )}
      {...props}
    >
      <C.Indicator className="text-primary-fg">
        {props.checked === "indeterminate" ? (
          <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h6" />
          </svg>
        ) : (
          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2.5 6.5l2.2 2.2 4.8-5" />
          </svg>
        )}
      </C.Indicator>
    </C.Root>
  );
}
