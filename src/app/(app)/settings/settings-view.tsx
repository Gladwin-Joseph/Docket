"use client";
import * as React from "react";
import { Database, Download, KeyRound, LoaderCircle, Plus, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useConfirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toaster";
import { PageHeader, Panel } from "@/components/app/shell";
import { ImportDialog } from "@/components/app/import-dialog";
import { StandardReminderControl } from "../reminders/reminders-view";
import { api, downloadExport, refreshAll, useDashboard, useMeta } from "@/lib/client/api";
import { OPTION_LABELS, type OptionKey } from "@/lib/fields";
import { plural } from "@/lib/utils";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Panel className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </Panel>
  );
}

/** One dropdown list. Every add and remove is saved straight away. */
function OptionEditor({
  k,
  values,
  onSave,
}: {
  k: OptionKey;
  values: string[];
  onSave: (k: OptionKey, next: string[]) => Promise<boolean>;
}) {
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const label = OPTION_LABELS[k];
  const inputId = `opt-${k}`;

  async function add() {
    const t = draft.trim();
    if (!t) return;
    if (values.some((v) => v.toLowerCase() === t.toLowerCase())) {
      setError(`“${t}” is already in this list.`);
      return;
    }
    setBusy(true);
    const ok = await onSave(k, [...values, t]);
    setBusy(false);
    if (ok) {
      setDraft("");
      setError(null);
      toast.success(`Added “${t}” to ${label}`);
    }
  }

  async function remove(v: string) {
    const before = values;
    const ok = await onSave(
      k,
      values.filter((x) => x !== v),
    );
    if (ok)
      toast(`Removed “${v}” from ${label}`, {
        description: "Cases that already use it keep their value.",
        action: { label: "Undo", onClick: () => onSave(k, before) },
      });
  }

  return (
    <div className="border-b border-line py-5 first:pt-0 last:border-0 last:pb-0">
      <label htmlFor={inputId} className="mb-2 block text-[13px] font-medium text-ink-2">
        {label} <span className="font-normal text-ink-3">({values.length})</span>
      </label>
      <div className="flex flex-wrap gap-1.5">
        {values.length === 0 && <span className="text-[13px] text-ink-3">No options yet.</span>}
        {values.map((v) => (
          <span
            key={v}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-line-2 bg-surface pl-3 pr-1 text-[13px]"
          >
            {v}
            <button
              type="button"
              onClick={() => remove(v)}
              className="rounded-full p-0.5 text-ink-3 hover:bg-surface-3 hover:text-critical"
              aria-label={`Remove ${v}`}
              title={`Remove ${v}`}
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
      </div>
      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Input
          id={inputId}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          placeholder={`New ${label.toLowerCase()} option`}
          aria-invalid={error ? true : undefined}
          className="h-9 w-full sm:w-72"
          autoComplete="off"
        />
        <Button type="submit" variant="primary" size="md" disabled={!draft.trim() || busy}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Plus />}
          Add
        </Button>
      </form>
      {error && <p className="mt-1.5 text-xs text-critical">{error}</p>}
    </div>
  );
}

export function SettingsView() {
  const confirm = useConfirm();
  const { data: meta, mutate } = useMeta();
  const { data: dash } = useDashboard();
  const [importOpen, setImportOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const options = meta?.settings.options ?? null;
  const demoCount = dash?.totals.demo ?? 0;

  /** Saves one list and refreshes the dropdowns everywhere, including the case form. */
  async function saveOption(k: OptionKey, next: string[]): Promise<boolean> {
    try {
      await api("/api/settings", "PUT", { options: { [k]: next } });
      await mutate();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the list");
      return false;
    }
  }

  async function addDemo() {
    setBusy(true);
    try {
      const r = await api<{ added: number }>("/api/demo", "POST");
      await refreshAll();
      toast.success(`Added ${r.added} sample cases`);
    } finally {
      setBusy(false);
    }
  }

  async function removeDemo() {
    const ok = await confirm({
      title: `Remove ${plural(demoCount, "sample case")}?`,
      description: "Only cases added as sample data are removed. Your own cases stay as they are.",
      confirmLabel: "Remove sample cases",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await api<{ removed: number }>("/api/demo", "DELETE");
      await refreshAll();
      toast.success(`Removed ${r.removed} sample cases`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-5">
        <Section
          title="Reminders"
          description="Every case with a next hearing date gets this reminder in the bell. You can give any case its own reminders on the case page."
        >
          <StandardReminderControl />
          <p className="mt-3 text-[13px] text-ink-3">Cases with custom reminders keep their own timing when you change this.</p>
        </Section>

        <Section
          title="Dropdown lists"
          description="The choices offered when you add or edit a case. Changes save straight away and show up in the form at once. You can still type a new value on any case."
        >
          {options ? (
            (Object.keys(OPTION_LABELS) as OptionKey[]).map((k) => (
              <OptionEditor key={k} k={k} values={options[k] ?? []} onSave={saveOption} />
            ))
          ) : (
            <div className="h-40 animate-pulse rounded-xl bg-surface-3/60" />
          )}
        </Section>

        <Section
          title="Excel"
          description="Import and export use your register's exact 38 columns, in the same order and with the same headers."
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload /> Import from Excel
            </Button>
            <Button variant="secondary" onClick={() => downloadExport().then(() => toast.success("Exported all cases"))}>
              <Download /> Export all cases
            </Button>
          </div>
        </Section>

        <Section
          title="Sample data"
          description="Adds 24 made-up cases so you can see the dashboard and calendar with some volume. Remove them in one click when you're done."
        >
          <div className="flex flex-wrap items-center gap-3">
            {demoCount > 0 ? (
              <>
                <span className="text-sm text-ink-2">{plural(demoCount, "sample case")} in the register</span>
                <Button variant="danger-ghost" onClick={removeDemo} disabled={busy}>
                  Remove sample cases
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={addDemo} disabled={busy}>
                Add sample cases
              </Button>
            )}
          </div>
        </Section>

        <Section title="Sign-in" description="A single admin login for now. Email sign-in for your team can be added later.">
          <div className="flex items-start gap-3 rounded-xl bg-surface-2 p-4 text-sm">
            <KeyRound className="mt-0.5 size-4 shrink-0 text-ink-3" />
            <p className="leading-relaxed text-ink-2">
              Change the username and password by setting{" "}
              <code className="rounded bg-surface-3 px-1 text-xs">ADMIN_USERNAME</code> and{" "}
              <code className="rounded bg-surface-3 px-1 text-xs">ADMIN_PASSWORD</code> in the{" "}
              <code className="rounded bg-surface-3 px-1 text-xs">.env</code> file, then restart the app.
            </p>
          </div>
        </Section>

        <Section title="Database" description="Everything is saved in one SQLite file on this computer.">
          <div className="flex items-start gap-3 rounded-xl bg-surface-2 p-4 text-sm">
            <Database className="mt-0.5 size-4 shrink-0 text-ink-3" />
            <p className="leading-relaxed text-ink-2">
              The file is <code className="rounded bg-surface-3 px-1 text-xs">data/docket.db</code> inside the project folder. To
              back it up, stop the app and copy that file, or export to Excel.
            </p>
          </div>
        </Section>
      </div>
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </>
  );
}
