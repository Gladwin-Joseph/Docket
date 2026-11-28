"use client";
import * as React from "react";
import { Tooltip as T } from "radix-ui";

export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <T.Provider delayDuration={300}>{children}</T.Provider>;
}

export function Tip({
  content,
  children,
  side = "top",
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className="z-[60] max-w-64 rounded-lg bg-[#141c24] px-2.5 py-1.5 text-xs leading-snug text-white shadow-overlay data-[state=delayed-open]:animate-in dark:bg-[#e8ebe5] dark:text-[#11171c]"
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
