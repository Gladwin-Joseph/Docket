import { cn } from "@/lib/utils";
import { isClosed } from "@/lib/fields";
import { todayISO, daysBetween } from "@/lib/dates";

export function StatusPill({ status, className }: { status: string | null | undefined; className?: string }) {
  if (!status) return <span className="text-ink-3">Not set</span>;
  const closed = isClosed(status);
  const pending = status.trim().toUpperCase() === "PENDING";
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium",
        closed ? "bg-closed-soft text-closed" : pending ? "bg-pending-soft text-pending" : "bg-manila-soft text-manila-ink",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", closed ? "bg-closed" : pending ? "bg-pending" : "bg-manila")} />
      {capitalize(status)}
    </span>
  );
}

export function capitalize(s: string) {
  const t = s.trim();
  if (t === t.toUpperCase() && t.length > 3) return t.charAt(0) + t.slice(1).toLowerCase();
  return t;
}

/** How close a hearing is: overdue (passed but still open), this week, or later. */
export function hearingUrgency(date: string | null | undefined, status: string | null | undefined) {
  if (!date) return "none" as const;
  if (isClosed(status)) return "closed" as const;
  const n = daysBetween(todayISO(), date);
  if (n < 0) return "overdue" as const;
  if (n <= 7) return "soon" as const;
  return "later" as const;
}

export function urgencyClasses(u: ReturnType<typeof hearingUrgency>) {
  switch (u) {
    case "overdue":
      return "text-critical";
    case "soon":
      return "text-warning";
    case "closed":
      return "text-ink-3";
    default:
      return "text-ink";
  }
}
