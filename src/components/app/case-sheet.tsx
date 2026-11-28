"use client";
import * as React from "react";
import Link from "next/link";
import { Dialog as D } from "radix-ui";
import { ArrowUpRight, Gavel, Pencil } from "lucide-react";
import { SheetContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCase } from "@/lib/client/api";
import { fmtDate, isISODate, relativeDays } from "@/lib/dates";
import { StatusPill, hearingUrgency } from "./status";
import { HearingDialog } from "./hearing-dialog";
import { describeDays } from "./reminder-editor";
import { cn } from "@/lib/utils";

/** Quick look at a case from the calendar or dashboard. */
export function CaseSheet({ caseId, onClose }: { caseId: number | null; onClose: () => void }) {
  const { data } = useCase(caseId);
  const [hearingOpen, setHearingOpen] = React.useState(false);
  const c = data?.case;
  const u = c ? hearingUrgency(c.nextHearingDate, c.caseStatus) : "none";

  const rows: [string, React.ReactNode][] = c
    ? [
        ["Court", c.consumerCourtNameArea],
        ["Hearing status", c.hearingStatus],
        ["Hearing remarks", c.hearingRemarks],
        ["Advocate", c.advocateName],
        ["Person handling", c.personHandlingCase],
        ["ZSM / RSM", [c.zsmName, c.rsmName].filter(Boolean).join(" / ") || null],
        ["Product", [c.product, c.modelNumber].filter(Boolean).join(", ") || null],
        ["Contact", c.contactNumber],
        ["Reminders", c.nextHearingDate ? (c.reminderDays ? describeDays(c.reminderDays) : "Standard") : null],
      ]
    : [];

  return (
    <D.Root open={caseId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined}>
        {!c ? (
          <div className="space-y-3 p-6">
            <D.Title className="sr-only">Loading case</D.Title>
            <div className="h-6 w-40 animate-pulse rounded bg-surface-3" />
            <div className="h-4 w-56 animate-pulse rounded bg-surface-3" />
          </div>
        ) : (
          <>
            <div className="border-b border-line p-6 pr-12">
              <div className="mb-3 flex items-center gap-2">
                <StatusPill status={c.caseStatus} />
                {c.noticeType && <span className="text-xs text-ink-3">{c.noticeType}</span>}
              </div>
              <D.Title className="text-xl font-semibold tracking-tight">{c.caseNo ?? c.customerName ?? `SR ${c.sr}`}</D.Title>
              <p className="mt-1 text-sm text-ink-2">
                {c.customerName}
                {c.sr != null && (
                  <span className="text-ink-3">
                    {c.customerName ? ", " : ""}SR {c.sr}
                  </span>
                )}
              </p>
            </div>
            <div className="scrollbar-thin flex-1 overflow-y-auto p-6">
              <div
                className={cn(
                  "rounded-xl p-4",
                  u === "overdue" ? "bg-critical-soft" : u === "soon" ? "bg-warning-soft" : "bg-surface-2",
                )}
              >
                <p className="text-xs text-ink-2">Next hearing</p>
                {c.nextHearingDate ? (
                  <>
                    <p className={cn("mt-0.5 text-lg font-semibold", u === "overdue" && "text-critical")}>
                      {fmtDate(c.nextHearingDate, "EEEE, d MMMM yyyy")}
                    </p>
                    <p className="text-[13px] text-ink-2">
                      {u === "overdue" ? "This date has passed. Add the next hearing date." : relativeDays(c.nextHearingDate)}
                    </p>
                  </>
                ) : (
                  <p className="mt-0.5 font-semibold text-ink-3">Not set</p>
                )}
              </div>
              <dl className="mt-5 space-y-3">
                {rows.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 text-sm">
                    <dt className="text-ink-3">{label}</dt>
                    <dd className={cn("min-w-0 break-words", !value && "text-ink-3")}>{value || "–"}</dd>
                  </div>
                ))}
              </dl>
              {c.prevHearingDates.length > 0 && (
                <div className="mt-5">
                  <p className="mb-2 text-sm text-ink-3">Previous hearings</p>
                  <div className="flex flex-wrap gap-1.5">
                    {c.prevHearingDates.map((d) => (
                      <span key={d} className="rounded-full border border-line px-2 py-0.5 text-xs tabular">
                        {isISODate(d) ? fmtDate(d) : d}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-2 border-t border-line p-4">
              <Button variant="manila" className="flex-1" onClick={() => setHearingOpen(true)}>
                <Gavel /> Update hearing
              </Button>
              <Button asChild variant="secondary" size="icon" aria-label="Edit case">
                <Link href={`/cases/${c.id}/edit`}>
                  <Pencil />
                </Link>
              </Button>
              <Button asChild variant="primary">
                <Link href={`/cases/${c.id}`}>
                  Open case <ArrowUpRight />
                </Link>
              </Button>
            </div>
            <HearingDialog c={c} open={hearingOpen} onOpenChange={setHearingOpen} />
          </>
        )}
      </SheetContent>
    </D.Root>
  );
}
