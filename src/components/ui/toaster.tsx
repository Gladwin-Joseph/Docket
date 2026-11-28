"use client";
import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border-0 !bg-[var(--surface)] !text-[var(--ink)] !shadow-[var(--overlay-shadow)] !font-sans",
          description: "!text-[var(--ink-2)]",
          actionButton: "!bg-[var(--primary)] !text-[var(--primary-fg)]",
        },
      }}
    />
  );
}

export { toast } from "sonner";
