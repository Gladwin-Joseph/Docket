"use client";
import * as React from "react";
import { FileSpreadsheet, LoaderCircle, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { refreshAll } from "@/lib/client/api";
import { cn, plural } from "@/lib/utils";

interface Summary {
  totalRows: number;
  toCreate: number;
  toUpdate: number;
  skippedEmpty: number;
  matchedColumns: number;
  unknownColumns: string[];
  missingColumns: string[];
  warnings: string[];
}

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  // The body mounts fresh each time the dialog opens.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <ImportBody onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ImportBody({ onClose }: { onClose: () => void }) {
  const [file, setFile] = React.useState<File | null>(null);
  const [mode, setMode] = React.useState<"upsert" | "append">("upsert");
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function send(dryRun: boolean, f = file, m = mode) {
    if (!f) return;
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", f);
    fd.append("mode", m);
    if (dryRun) fd.append("dryRun", "1");
    const res = await fetch("/api/import", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "The file couldn't be read.");
      setSummary(null);
      return;
    }
    if (dryRun) setSummary(data.summary);
    else {
      const s = data.summary as Summary;
      toast.success(`Imported: ${s.toCreate} added, ${s.toUpdate} updated`);
      await refreshAll();
      onClose();
    }
  }

  function choose(f: File | undefined | null) {
    if (!f) return;
    setFile(f);
    setSummary(null);
    send(true, f);
  }

  return (
    <>
      <DialogTitle>Import from Excel</DialogTitle>
      <DialogDescription>
        Use a sheet with the same column headers as your register. Columns are matched by name, so their order doesn’t matter.
      </DialogDescription>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          choose(e.dataTransfer.files?.[0]);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
          drag ? "border-focus bg-focus/5" : "border-line-2 hover:border-ink-3",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(e) => choose(e.target.files?.[0])}
        />
        {file ? (
          <>
            <FileSpreadsheet className="mb-2 size-7 text-good" />
            <p className="text-sm font-medium">{file.name}</p>
            <p className="mt-1 text-xs text-ink-3">Click to choose a different file</p>
          </>
        ) : (
          <>
            <Upload className="mb-2 size-7 text-ink-3" />
            <p className="text-sm font-medium">Drop an .xlsx file here, or click to choose one</p>
            <p className="mt-1 text-xs text-ink-3">The first row should hold the headers</p>
          </>
        )}
      </div>

      <fieldset className="mt-5">
        <legend className="text-[13px] font-medium text-ink-2">When a row matches an existing case</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[
            { v: "upsert", t: "Update the existing case", d: "Matched by SR, then by Case No" },
            { v: "append", t: "Add every row as new", d: "Nothing existing is changed" },
          ].map((o) => (
            <label
              key={o.v}
              className={cn(
                "flex cursor-pointer gap-3 rounded-xl border p-3 text-sm",
                mode === o.v ? "border-ink bg-surface-2" : "border-line-2 hover:border-ink-3",
              )}
            >
              <input
                type="radio"
                name="mode"
                className="mt-0.5 accent-[var(--primary)]"
                checked={mode === o.v}
                onChange={() => {
                  setMode(o.v as "upsert" | "append");
                  if (file) send(true, file, o.v as "upsert" | "append");
                }}
              />
              <span>
                <span className="block font-medium">{o.t}</span>
                <span className="block text-xs text-ink-3">{o.d}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {busy && (
        <p className="mt-5 flex items-center gap-2 text-sm text-ink-2">
          <LoaderCircle className="size-4 animate-spin" /> Reading the file
        </p>
      )}
      {error && <p className="mt-5 rounded-lg bg-critical-soft px-3 py-2 text-sm text-critical">{error}</p>}
      {summary && !busy && (
        <div className="mt-5 rounded-xl bg-surface-2 p-4 text-sm">
          <div className="grid grid-cols-3 divide-x divide-line text-center">
            <div>
              <p className="text-2xl font-semibold tabular">{summary.toCreate}</p>
              <p className="text-xs text-ink-3">will be added</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tabular">{summary.toUpdate}</p>
              <p className="text-xs text-ink-3">will be updated</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tabular">{summary.matchedColumns}</p>
              <p className="text-xs text-ink-3">of 38 columns found</p>
            </div>
          </div>
          {(summary.unknownColumns.length > 0 || summary.missingColumns.length > 0 || summary.warnings.length > 0) && (
            <div className="mt-4 space-y-2 border-t border-line pt-3 text-xs text-ink-2">
              {summary.missingColumns.length > 0 && (
                <p>
                  <span className="font-medium text-ink">Not in the file:</span> {summary.missingColumns.join(", ")}. Those fields
                  stay as they are.
                </p>
              )}
              {summary.unknownColumns.length > 0 && (
                <p>
                  <span className="font-medium text-ink">Ignored columns:</span> {summary.unknownColumns.join(", ")}
                </p>
              )}
              {summary.warnings.map((w) => (
                <p key={w} className="text-warning">
                  {w}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" disabled={!summary || busy || summary.totalRows === 0} onClick={() => send(false)}>
          {summary ? `Import ${plural(summary.totalRows, "row")}` : "Import"}
        </Button>
      </DialogFooter>
    </>
  );
}
