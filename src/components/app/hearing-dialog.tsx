"use client";
import * as React from "react";
import { LoaderCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { DateField } from "@/components/ui/date-field";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/components/ui/toaster";
import { api, refreshAll, useMeta } from "@/lib/client/api";
import type { CaseRecord } from "@/lib/fields";
import { fmtDate } from "@/lib/dates";

/** Record what happened at a hearing and set the next date. */
export function HearingDialog({ c, open, onOpenChange }: { c: CaseRecord; open: boolean; onOpenChange: (o: boolean) => void }) {
  // The body mounts each time the dialog opens, so it always starts from the case's current values.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <HearingBody c={c} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function HearingBody({ c, onClose }: { c: CaseRecord; onClose: () => void }) {
  const { data: meta } = useMeta();
  const [next, setNext] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(c.hearingStatus);
  const [remarks, setRemarks] = React.useState(c.hearingRemarks ?? "");
  const [keep, setKeep] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const options = Array.from(
    new Set([...(meta?.settings.options.hearingStatus ?? []), ...(meta?.suggestions.hearingStatus ?? [])]),
  );

  async function save() {
    setBusy(true);
    try {
      await api(`/api/cases/${c.id}/hearing`, "POST", {
        nextHearingDate: next,
        hearingStatus: status,
        hearingRemarks: remarks,
        keepPrevious: keep,
      });
      toast.success(next ? `Next hearing set for ${fmtDate(next)}` : "Hearing updated");
      await refreshAll();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update the hearing");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DialogTitle>Update hearing</DialogTitle>
      <DialogDescription>
        {c.nextHearingDate
          ? `The current hearing is on ${fmtDate(c.nextHearingDate)}. Enter the date the court gave for the next one.`
          : "Set the date of the next hearing. Reminders are created from it."}
      </DialogDescription>
      <div className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="hd-next">Next hearing date</Label>
          <DateField id="hd-next" value={next} onChange={setNext} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hd-status">Hearing status</Label>
          <Combobox id="hd-status" value={status} onChange={setStatus} options={options} placeholder="Choose or type" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hd-remarks">Hearing remarks</Label>
          <Textarea
            id="hd-remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            rows={3}
            placeholder="What happened in court"
          />
        </div>
        {c.nextHearingDate && (
          <label className="flex items-start gap-2.5 rounded-xl bg-surface-2 p-3 text-sm">
            <Checkbox checked={keep} onCheckedChange={(v) => setKeep(v === true)} className="mt-0.5" />
            <span>
              Add {fmtDate(c.nextHearingDate)} to previous hearing dates
              <span className="block text-xs text-ink-3">Keeps the history in the Prev hg dates column.</span>
            </span>
          </label>
        )}
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={save} disabled={busy}>
          {busy && <LoaderCircle className="animate-spin" />}
          Save hearing
        </Button>
      </DialogFooter>
    </>
  );
}
