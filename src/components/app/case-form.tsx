"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { DateField } from "@/components/ui/date-field";
import { toast } from "@/components/ui/toaster";
import { ReminderEditor } from "./reminder-editor";
import {
  FIELD_BY_KEY,
  SECTIONS,
  SECTION_FIELD_ORDER,
  emptyCase,
  isClosed,
  type CaseFieldKey,
  type CaseRecord,
  type CaseValues,
  type SectionId,
} from "@/lib/fields";
import { ApiError, api, refreshAll, useMeta } from "@/lib/client/api";
import { fmtDate, isISODate, sortDateList, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";

type FormValues = CaseValues & { reminderDays: number[] | null };

const SUGGEST_KEYS = new Set<CaseFieldKey>([
  "zsmName",
  "rsmName",
  "personHandlingCase",
  "consumerCourtNameArea",
  "advocateName",
  "product",
  "courierAgency",
]);

function DateListField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-2">
      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((d) => (
            <span
              key={d}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-line-2 bg-surface pl-3 pr-1 text-[13px] tabular"
            >
              {isISODate(d) ? fmtDate(d) : d}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== d))}
                className="rounded-full p-0.5 text-ink-3 hover:bg-surface-3 hover:text-ink"
                aria-label={`Remove ${d}`}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[13px] text-ink-3">No previous hearings yet.</p>
      )}
      <div className="max-w-56">
        <DateField
          value={null}
          placeholder="Add a date: DD/MM/YYYY"
          onChange={(iso) => {
            if (iso && !value.includes(iso)) onChange(sortDateList([...value, iso]));
          }}
        />
      </div>
    </div>
  );
}

function FieldInput({
  k,
  control,
  options,
  suggestions,
  invalid,
}: {
  k: CaseFieldKey;
  control: Control<FormValues>;
  options: string[];
  suggestions: string[];
  invalid: boolean;
}) {
  const f = FIELD_BY_KEY[k];
  return (
    <Controller
      control={control}
      name={k}
      render={({ field }) => {
        const v = field.value as unknown;
        switch (f.type) {
          case "date":
            return <DateField id={k} value={(v as string) ?? null} onChange={field.onChange} invalid={invalid} />;
          case "select":
            return (
              <Combobox
                id={k}
                value={(v as string) ?? null}
                onChange={field.onChange}
                options={options}
                placeholder="Choose or type"
                invalid={invalid}
              />
            );
          case "dates":
            return <DateListField value={(v as string[]) ?? []} onChange={field.onChange} />;
          case "longtext":
            return (
              <Textarea
                id={k}
                value={(v as string) ?? ""}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                aria-invalid={invalid || undefined}
                rows={3}
              />
            );
          case "number":
            return (
              <Input
                id={k}
                inputMode="numeric"
                value={v === null || v === undefined ? "" : String(v)}
                onChange={(e) => {
                  const t = e.target.value.replace(/[^\d]/g, "");
                  field.onChange(t === "" ? null : Number(t));
                }}
                onBlur={field.onBlur}
                aria-invalid={invalid || undefined}
                className="tabular"
              />
            );
          default:
            return (
              <>
                <Input
                  id={k}
                  value={(v as string) ?? ""}
                  onChange={(e) => field.onChange(e.target.value)}
                  onBlur={field.onBlur}
                  list={suggestions.length ? `${k}-list` : undefined}
                  autoComplete="off"
                  aria-invalid={invalid || undefined}
                />
                {suggestions.length > 0 && (
                  <datalist id={`${k}-list`}>
                    {suggestions.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                )}
              </>
            );
        }
      }}
    />
  );
}

export function CaseForm({ initial }: { initial?: CaseRecord }) {
  const router = useRouter();
  const { data: meta } = useMeta();
  const isNew = !initial;
  const [activeSection, setActiveSection] = React.useState<SectionId>("identification");
  const sectionRefs = React.useRef<Record<string, HTMLElement | null>>({});

  const defaults = React.useMemo<FormValues>(() => {
    if (initial) {
      const v = {} as Record<string, unknown>;
      for (const k of Object.keys(FIELD_BY_KEY)) v[k] = initial[k as CaseFieldKey] ?? null;
      v.prevHearingDates = initial.prevHearingDates ?? [];
      v.reminderDays = initial.reminderDays;
      return v as FormValues;
    }
    return { ...emptyCase(), caseStatus: "PENDING", year: new Date().getFullYear(), reminderDays: null };
  }, [initial]);

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    formState: { errors, isDirty, isSubmitting },
    reset,
  } = useForm<FormValues>({ defaultValues: defaults });

  // Prefill the next SR for new cases once we know it.
  React.useEffect(() => {
    if (isNew && meta?.nextSr && getValues("sr") === null) setValue("sr", meta.nextSr);
  }, [isNew, meta?.nextSr]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fill Year from the date of receipt if Year is empty.
  const receipt = useWatch({ control, name: "dateOfReceipt" });
  React.useEffect(() => {
    if (receipt && isISODate(receipt) && !getValues("year")) setValue("year", Number(receipt.slice(0, 4)), { shouldDirty: true });
  }, [receipt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Warn before leaving with unsaved changes.
  React.useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (isDirty && !isSubmitting) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [isDirty, isSubmitting]);

  // Highlight the section you are looking at.
  React.useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActiveSection(vis.target.id.replace("section-", "") as SectionId);
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    Object.values(sectionRefs.current).forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const status = useWatch({ control, name: "caseStatus" });
  const closedDate = useWatch({ control, name: "caseClosedDate" });

  async function onSubmit(values: FormValues) {
    if (!values.caseNo?.trim() && !values.customerName?.trim() && values.sr === null) {
      setError("customerName", { message: "Add a customer name, case no or SR so you can find this case later." });
      document.getElementById("section-customer")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    try {
      const res = isNew
        ? await api<{ case: CaseRecord }>("/api/cases", "POST", values)
        : await api<{ case: CaseRecord }>(`/api/cases/${initial!.id}`, "PUT", values);
      reset(values);
      toast.success(isNew ? "Case added" : "Changes saved");
      await refreshAll();
      router.push(`/cases/${res.case.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.fields) {
        for (const [k, msg] of Object.entries(e.fields)) setError(k as CaseFieldKey, { message: msg });
        const first = Object.keys(e.fields)[0];
        if (first) document.getElementById(first)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      toast.error(e instanceof Error ? e.message : "Couldn't save the case");
    }
  }

  const optionsFor = (k: CaseFieldKey): string[] => {
    const f = FIELD_BY_KEY[k];
    const base = f.options ? (meta?.settings.options[f.options] ?? []) : [];
    const used = meta?.suggestions[k] ?? [];
    return Array.from(new Set([...base, ...used]));
  };

  const errorCount = Object.keys(errors).length;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="pb-24">
      <div className="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav className="sticky top-20 hidden self-start lg:block" aria-label="Form sections">
          <ol className="space-y-0.5 border-l border-line">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#section-${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`section-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={cn(
                    "-ml-px block border-l-2 py-1.5 pl-4 text-[13px] transition-colors",
                    activeSection === s.id
                      ? "border-manila font-semibold text-ink"
                      : "border-transparent text-ink-3 hover:text-ink",
                  )}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-5">
          {SECTIONS.map((s) => (
            <section
              key={s.id}
              id={`section-${s.id}`}
              ref={(el) => {
                sectionRefs.current[s.id] = el;
              }}
              className="scroll-mt-20 rounded-2xl border border-line bg-surface p-5 sm:p-6"
            >
              <h2 className="mb-5 text-base font-semibold tracking-tight">{s.title}</h2>
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                {SECTION_FIELD_ORDER[s.id].map((k) => {
                  const f = FIELD_BY_KEY[k];
                  const err = errors[k]?.message as string | undefined;
                  return (
                    <div
                      key={k}
                      className={cn("space-y-1.5", (f.wide || f.type === "longtext" || f.type === "dates") && "sm:col-span-2")}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <Label htmlFor={k}>{f.label}</Label>
                        <span className="text-2xs text-ink-3" title={`Excel column ${f.col}: ${f.excel}`}>
                          {f.col}
                        </span>
                      </div>
                      <FieldInput
                        k={k}
                        control={control}
                        options={optionsFor(k)}
                        suggestions={SUGGEST_KEYS.has(k) ? (meta?.suggestions[k] ?? []) : []}
                        invalid={!!err}
                      />
                      {err ? (
                        <p className="text-xs text-critical">{err}</p>
                      ) : f.hint ? (
                        <p className="text-xs text-ink-3">{f.hint}</p>
                      ) : null}
                      {k === "caseClosedDate" && isClosed(status) && !closedDate && (
                        <button
                          type="button"
                          className="text-xs font-medium text-pending hover:underline"
                          onClick={() => setValue("caseClosedDate", todayISO(), { shouldDirty: true })}
                        >
                          Status is Closed. Set the closed date to today
                        </button>
                      )}
                    </div>
                  );
                })}
                {s.id === "hearing" && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Reminders</Label>
                    <Controller
                      control={control}
                      name="reminderDays"
                      render={({ field }) => (
                        <ReminderEditor
                          value={field.value}
                          onChange={field.onChange}
                          defaultDays={meta?.settings.defaultReminderDays ?? 7}
                        />
                      )}
                    />
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-md lg:left-60">
        <div className="flex items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <p className="hidden text-[13px] text-ink-3 sm:block">
            {errorCount ? (
              <span className="text-critical">
                {errorCount === 1 ? "1 field needs fixing" : `${errorCount} fields need fixing`}
              </span>
            ) : isDirty ? (
              "Unsaved changes"
            ) : isNew ? (
              "All 38 fields from your sheet. Fill in what you have."
            ) : (
              "No changes yet"
            )}
          </p>
          <div className="ml-auto flex gap-2">
            <Button asChild variant="ghost">
              <Link href={isNew ? "/cases" : `/cases/${initial!.id}`}>Cancel</Link>
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting || (!isNew && !isDirty)}>
              {isSubmitting && <LoaderCircle className="animate-spin" />}
              {isNew ? "Add case" : "Save changes"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
