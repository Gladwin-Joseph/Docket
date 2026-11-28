"use client";
import { CasesTable } from "./cases-table";
import { useIsClient } from "@/lib/client/use-is-client";

/** The table remembers your columns and filters in the browser, so it renders on the client only. */
export function CasesPage() {
  const isClient = useIsClient();
  if (!isClient)
    return (
      <div className="space-y-4 pt-2">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-surface-3/60" />
        <div className="h-[480px] animate-pulse rounded-2xl bg-surface-3/60" />
      </div>
    );
  return <CasesTable />;
}
