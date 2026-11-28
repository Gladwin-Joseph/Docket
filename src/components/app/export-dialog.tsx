"use client";
import * as React from "react";
import { endOfMonth, endOfYear, startOfMonth, startOfYear, subMonths, subYears } from "date-fns";
import { Download, LoaderCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label, fieldBase } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/components/ui/toaster";
import { downloadExport, useCases } from "@/lib/client/api";
import { FIELD_BY_KEY, type CaseFieldKey, type CaseRecord } from "@/lib/fields";
import { fmtDate, toISODate, todayISO } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";

/** The date columns you can filter the download by. */
const DATE_OPTIONS: CaseFieldKey[] = [
  "dateOfReceipt",
  "nextHearingDate",
  "mailRecdSendDate",
  "responseDate",
  "caseClosedDate",
  "purchaseInvoiceDate",
];

type Preset = "all" | "thisMonth" | "lastMonth" | "last3" | "thisYear" | "lastYear" | "custom";

const PRESETS: { id: Preset; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "thisMonth", label: "This month" },
  { id: "lastMonth", label: "Last month" },
  { id: "last3", label: "Last 3 months" },
  { id: "thisYear", label: "This year" },
  { id: "lastYear", label: "Last year" },
];

function rangeFor(p: Preset): { from: string | null; to: string | null } {
  const now = new Date();
  switch (p) {
    case "thisMonth":
      return { from: toISODate(startOfMonth(now)), to: toISODate(endOfMonth(now)) };
    case "lastMonth": {
      const m = subMonths(now, 1);
      return { from: toISODate(startOfMonth(m)), to: toISODate(endOfMonth(m)) };
    }
    case "last3":
      return { from: toISODate(startOfMonth(subMonths(now, 2))), to: toISODate(endOfMonth(now)) };
    case "thisYear":
      return { from: toISODate(startOfYear(now)), to: toISODate(endOfYear(now)) };
    case "lastYear": {
      const y = subYears(now, 1);
      return { from: toISODate(startOfYear(y)), to: toISODate(endOfYear(y)) };
    }
    default:
      return { from: null, to: null };
  }
}

/**
 * Download cases to Excel with all 38 columns, in your register's format.
 * Pick which date to filter by, a date range, and optionally status and notice type.
 */
export function ExportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <ExportBody onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ExportBody({ onClose }: { onClose: () => void }) {
  const { data } = useCases();
  const all = React.useMemo(() => data?.cases ?? [], [data]);

  const [field, setField] = React.useState<CaseFieldKey>("dateOfReceipt");
  const [preset, setPreset] = React.useState<Preset>("all");
  const [from, setFrom] = React.useState<string | null>(null);
  const [to, setTo] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState("all");
  const [noticeType, setNoticeType] = React.useState("all");
  const [includeBlank, setIncludeBlank] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const statuses = React.useMemo(
    () => Array.from(new Set(all.map((c) => c.caseStatus).filter((x): x is string => !!x))).sort(),
    [all],
  );
  const noticeTypes = React.useMemo(
    () => Array.from(new Set(all.map((c) => c.noticeType).filter((x): x is string => !!x))).sort(),
    [all],
  );

  const hasRange = from !== null || to !== null;
  const badRange = !!from && !!to && from > to;

  const matches = React.useMemo(() => {
    if (badRange) return [] as CaseRecord[];
    return all.filter((c) => {
      if (status !== "all" && c.caseStatus !== status) return false;
      if (noticeType !== "all" && c.noticeType !== noticeType) return false;
      if (!hasRange) return true;
      const v = c[field] as string | null;
      if (!v) return includeBlank;
      if (from && v < from) return false;
      if (to && v > to) return false;
      return true;
    });
  }, [all, status, noticeType, hasRange, field, from, to, includeBlank, badRange]);

  function choosePreset(p: Preset) {
    setPreset(p);
    const r = rangeFor(p);
    setFrom(r.from);
    setTo(r.to);
  }

  function fileName() {
    const parts = ["cases"];
    if (hasRange)
      parts.push(FIELD_BY_KEY[field].label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), from ?? "start", "to", to ?? todayISO());
    else parts.push("all", todayISO());
    if (status !== "all") parts.push(status.toLowerCase());
    if (noticeType !== "all") parts.push(noticeType.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
    return parts.join("_") + ".xlsx";
  }

  async function download() {
    setBusy(true);
    try {
      await downloadExport(
        matches.map((c) => c.id),
        fileName(),
      );
      toast.success(`Downloaded ${plural(matches.length, "case")} to Excel`);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed");
    } finally {
      setBusy(false);
    }
  }

  const fieldLabel = FIELD_BY_KEY[field].label.toLowerCase();

  return (
    <>
      <DialogTitle>Download to Excel</DialogTitle>
      <DialogDescription>All 38 columns, with the same headers and order as your register.</DialogDescription>

      <div className="mt-5 space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="exp-field">Filter by date</Label>
          <select
            id="exp-field"
            value={field}
            onChange={(e) => setField(e.target.value as CaseFieldKey)}
            className={cn(fieldBase, "h-9")}
          >
            {DATE_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {FIELD_BY_KEY[k].label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Date range">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={preset === p.id}
              onClick={() => choosePreset(p.id)}
              className={cn(
                "h-8 rounded-lg border px-3 text-[13px] font-medium transition-colors",
                preset === p.id ? "border-ink bg-ink text-canvas" : "border-line-2 text-ink-2 hover:border-ink-3 hover:text-ink",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="exp-from">From</Label>
            <DateField
              id="exp-from"
              value={from}
              placeholder="Earliest"
              onChange={(v) => {
                setFrom(v);
                setPreset("custom");
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="exp-to">To</Label>
            <DateField
              id="exp-to"
              value={to}
              placeholder="Latest"
              onChange={(v) => {
                setTo(v);
                setPreset("custom");
              }}
            />
          </div>
        </div>
        {badRange && <p className="-mt-2 text-xs text-critical">The From date is after the To date.</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="exp-status">Case status</Label>
            <select id="exp-status" value={status} onChange={(e) => setStatus(e.target.value)} className={cn(fieldBase, "h-9")}>
              <option value="all">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="exp-notice">Notice type</Label>
            <select
              id="exp-notice"
              value={noticeType}
              onChange={(e) => setNoticeType(e.target.value)}
              className={cn(fieldBase, "h-9")}
            >
              <option value="all">All notice types</option>
              {noticeTypes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasRange && (
          <label className="flex items-start gap-2.5 text-sm">
            <Checkbox checked={includeBlank} onCheckedChange={(v) => setIncludeBlank(v === true)} className="mt-0.5" />
            <span>
              Also include cases with no {fieldLabel}
              <span className="block text-xs text-ink-3">Otherwise they are left out when a date range is set.</span>
            </span>
          </label>
        )}

        <div className="rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <span className="font-semibold tabular">{plural(matches.length, "case")}</span>
          <span className="text-ink-2">
            {" "}
            of {all.length} will be downloaded
            {hasRange && !badRange
              ? `, ${fieldLabel} ${from ? `from ${fmtDate(from)}` : ""}${from && to ? " " : ""}${to ? `to ${fmtDate(to)}` : ""}`
              : ""}
            .
          </span>
        </div>
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={download} disabled={busy || matches.length === 0}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
          Download {matches.length ? plural(matches.length, "case") : ""}
        </Button>
      </DialogFooter>
    </>
  );
}
