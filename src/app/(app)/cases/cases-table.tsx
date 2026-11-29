"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Ellipsis,
  Eye,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { MultiSelect } from "@/components/ui/combobox";
import {
  Dropdown,
  DropdownCheckboxItem,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { useConfirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toaster";
import { PageHeader, Panel } from "@/components/app/shell";
import { StatusPill, hearingUrgency, urgencyClasses } from "@/components/app/status";
import { ImportDialog } from "@/components/app/import-dialog";
import { ExportDialog } from "@/components/app/export-dialog";
import { api, downloadExport, refreshAll, useCases } from "@/lib/client/api";
import { FIELDS, FIELD_BY_KEY, type CaseFieldKey, type CaseRecord, isClosed } from "@/lib/fields";
import { addDaysISO, fmtDate, isISODate, relativeDays, todayISO } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";

const DEFAULT_COLUMNS: CaseFieldKey[] = [
  "sr",
  "caseNo",
  "caseStatus",
  "customerName",
  "noticeType",
  "state",
  "consumerCourtNameArea",
  "nextHearingDate",
  "hearingStatus",
  "zsmName",
  "advocateName",
];

const COLS_KEY = "docket-columns-v1";
const FILTERS_KEY = "docket-filters-v1";

type HearingFilter = "all" | "week" | "overdue" | "none" | "upcoming";

interface Filters {
  q: string;
  status: string[];
  state: string[];
  noticeType: string[];
  year: string[];
  zsm: string[];
  advocate: string[];
  hearing: HearingFilter;
}

const EMPTY_FILTERS: Filters = { q: "", status: [], state: [], noticeType: [], year: [], zsm: [], advocate: [], hearing: "all" };

function useStored<T>(key: string, initial: T, storage: "local" | "session" = "local") {
  // Only rendered on the client (see page.tsx), so storage can be read up front.
  const [value, setValue] = React.useState<T>(() => {
    try {
      const s = (storage === "local" ? localStorage : sessionStorage).getItem(key);
      if (s) return { ...initial, ...JSON.parse(s) } as T;
    } catch {}
    return initial;
  });
  React.useEffect(() => {
    try {
      (storage === "local" ? localStorage : sessionStorage).setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value, storage]);
  return [value, setValue] as const;
}

function cellText(c: CaseRecord, key: CaseFieldKey): string {
  const v = c[key];
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map((x) => (isISODate(x) ? fmtDate(x) : x)).join(", ");
  if (FIELD_BY_KEY[key].type === "date") return fmtDate(v as string);
  return String(v);
}

function sortValue(c: CaseRecord, key: CaseFieldKey): string | number {
  const v = c[key];
  if (v === null || v === undefined || (Array.isArray(v) && !v.length)) return "";
  if (Array.isArray(v)) return v.length;
  if (typeof v === "number") return v;
  return String(v).toLowerCase();
}

function Cell({ c, k }: { c: CaseRecord; k: CaseFieldKey }) {
  if (k === "caseStatus") return <StatusPill status={c.caseStatus} />;
  if (k === "nextHearingDate") {
    if (!c.nextHearingDate) return <span className="text-ink-3">No date</span>;
    const u = hearingUrgency(c.nextHearingDate, c.caseStatus);
    return (
      <span className="block leading-tight">
        <span className={cn("block font-medium tabular", urgencyClasses(u))}>{fmtDate(c.nextHearingDate)}</span>
        {u !== "closed" && <span className="block text-xs text-ink-3">{relativeDays(c.nextHearingDate)}</span>}
      </span>
    );
  }
  if (k === "caseNo")
    return c.caseNo ? <span className="font-semibold">{c.caseNo}</span> : <span className="text-ink-3">Not filed</span>;
  if (k === "prevHearingDates") {
    const n = c.prevHearingDates.length;
    return n ? <span className="tabular">{plural(n, "date")}</span> : <span className="text-ink-3">None</span>;
  }
  const text = cellText(c, k);
  if (!text) return <span className="text-ink-3">–</span>;
  const f = FIELD_BY_KEY[k];
  if (f.type === "longtext" || f.wide)
    return (
      <span className="line-clamp-2 max-w-[22rem]" title={text}>
        {text}
      </span>
    );
  return <span className={cn(f.type === "number" || f.type === "date" ? "tabular" : "")}>{text}</span>;
}

export function CasesTable() {
  const router = useRouter();
  const confirm = useConfirm();
  const { data, isLoading, error } = useCases();
  const [columns, setColumns] = useStored<{ keys: CaseFieldKey[] }>(COLS_KEY, { keys: DEFAULT_COLUMNS });
  const [filters, setFiltersRaw] = useStored<Filters>(FILTERS_KEY, EMPTY_FILTERS, "session");
  const [sort, setSort] = React.useState<{ key: CaseFieldKey; dir: "asc" | "desc" }>({ key: "sr", dir: "desc" });
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(25);
  const [rawSelected, setSelected] = React.useState<Set<number>>(new Set());
  // Changing filters always goes back to the first page.
  const setFilters: typeof setFiltersRaw = (v) => {
    setFiltersRaw(v);
    setPage(0);
  };
  const [importOpen, setImportOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);

  const all = React.useMemo(() => data?.cases ?? [], [data]);
  const today = todayISO();

  const facet = React.useCallback(
    (pick: (c: CaseRecord) => string | number | null) => {
      const m = new Map<string, number>();
      for (const c of all) {
        const v = pick(c);
        if (v === null || v === undefined || v === "") continue;
        m.set(String(v), (m.get(String(v)) ?? 0) + 1);
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, count]) => ({ value, count }));
    },
    [all],
  );

  const filtered = React.useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const weekEnd = addDaysISO(today, 7);
    const inList = (list: string[], v: string | number | null) => !list.length || (v !== null && list.includes(String(v)));
    const rows = all.filter((c) => {
      if (!inList(filters.status, c.caseStatus)) return false;
      if (!inList(filters.state, c.state)) return false;
      if (!inList(filters.noticeType, c.noticeType)) return false;
      if (!inList(filters.year, c.year)) return false;
      if (!inList(filters.zsm, c.zsmName)) return false;
      if (!inList(filters.advocate, c.advocateName)) return false;
      const open = !isClosed(c.caseStatus);
      const d = c.nextHearingDate;
      if (filters.hearing === "week" && !(open && d && d >= today && d <= weekEnd)) return false;
      if (filters.hearing === "overdue" && !(open && d && d < today)) return false;
      if (filters.hearing === "none" && !(open && !d)) return false;
      if (filters.hearing === "upcoming" && !(open && d && d >= today)) return false;
      if (q) {
        const hay = FIELDS.map((f) => cellText(c, f.key))
          .join(" ")
          .toLowerCase();
        if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      const av = sortValue(a, sort.key);
      const bv = sortValue(b, sort.key);
      if (av === "" && bv !== "") return 1;
      if (bv === "" && av !== "") return -1;
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return b.id - a.id;
    });
  }, [all, filters, sort, today]);

  // Ignore selections for rows that no longer exist.
  const selected = React.useMemo(() => {
    const ids = new Set(all.map((c) => c.id));
    return new Set([...rawSelected].filter((id) => ids.has(id)));
  }, [all, rawSelected]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const visible = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const cols = columns.keys.filter((k) => FIELD_BY_KEY[k]);
  const activeFilterCount =
    filters.status.length +
    filters.state.length +
    filters.noticeType.length +
    filters.year.length +
    filters.zsm.length +
    filters.advocate.length +
    (filters.hearing !== "all" ? 1 : 0);

  const allVisibleSelected = visible.length > 0 && visible.every((c) => selected.has(c.id));
  const someSelected = visible.some((c) => selected.has(c.id));
  const allFilteredSelected = filtered.length > 0 && filtered.every((c) => selected.has(c.id));

  function toggleSort(key: CaseFieldKey) {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "nextHearingDate" ? "asc" : "asc" },
    );
  }

  async function deleteIds(ids: number[]) {
    const one = ids.length === 1;
    const everything = ids.length > 1 && ids.length === all.length;
    const ok = await confirm({
      title: one ? "Delete this case?" : everything ? `Delete all ${ids.length} cases?` : `Delete ${plural(ids.length, "case")}?`,
      description: everything
        ? "This permanently removes every case in your register, with its hearing history and reminders. It can't be undone. Download an Excel copy first if you might need them."
        : one
          ? "This removes the case, its hearing history and its reminders. Export to Excel first if you want a copy."
          : "This removes these cases, their hearing history and their reminders. It can't be undone. Export to Excel first if you want a copy.",
      confirmLabel: one ? "Delete case" : everything ? `Delete all ${ids.length} cases` : `Delete ${plural(ids.length, "case")}`,
      // Big deletes need the word typed, so they can't happen with one stray click.
      confirmText: ids.length >= 10 ? "DELETE" : undefined,
      danger: true,
    });
    if (!ok) return;
    try {
      await api("/api/cases", "DELETE", { ids });
      setSelected(new Set());
      toast.success(ids.length === 1 ? "Case deleted" : `${plural(ids.length, "case")} deleted`);
      refreshAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete");
    }
  }

  async function exportRows(ids?: number[]) {
    try {
      await downloadExport(ids);
      toast.success(ids ? `Exported ${plural(ids.length, "case")}` : "Exported all cases");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  }

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  return (
    <>
      <PageHeader
        title="Cases"
        description={data ? `${plural(all.length, "case")} in the register` : "Loading the register"}
        actions={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload /> Import
            </Button>
            <Dropdown>
              <DropdownTrigger asChild>
                <Button variant="secondary">
                  <Download /> Export
                </Button>
              </DropdownTrigger>
              <DropdownContent>
                <DropdownItem onSelect={() => exportRows(filtered.map((c) => c.id))} disabled={!filtered.length}>
                  Export {filtered.length === all.length ? "all" : `${filtered.length} filtered`} cases
                </DropdownItem>
                {filtered.length !== all.length && (
                  <DropdownItem onSelect={() => exportRows()}>Export all {all.length} cases</DropdownItem>
                )}
                <DropdownSeparator />
                <DropdownItem onSelect={() => setExportOpen(true)}>Choose dates and filters…</DropdownItem>
              </DropdownContent>
            </Dropdown>
            <Button asChild variant="primary">
              <Link href="/cases/new">
                <Plus /> Add case
              </Link>
            </Button>
          </>
        }
      />

      <Panel className="overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-56 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <input
                value={filters.q}
                onChange={(e) => set("q", e.target.value)}
                placeholder="Search every field"
                className="h-9 w-full rounded-lg border border-line-2 bg-surface pl-9 pr-8 text-sm hover:border-ink-3 focus:border-focus focus:outline-none focus:ring-3 focus:ring-focus/15"
              />
              {filters.q && (
                <button
                  onClick={() => set("q", "")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-3 hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <div className="flex rounded-lg border border-line-2 p-0.5 text-[13px]" role="tablist" aria-label="Hearing filter">
              {(
                [
                  ["all", "All"],
                  ["upcoming", "Upcoming"],
                  ["week", "Next 7 days"],
                  ["overdue", "Date passed"],
                  ["none", "No date"],
                ] as [HearingFilter, string][]
              ).map(([v, l]) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={filters.hearing === v}
                  onClick={() => set("hearing", v)}
                  className={cn(
                    "h-7 rounded-md px-2.5 font-medium transition-colors",
                    filters.hearing === v ? "bg-ink text-canvas" : "text-ink-2 hover:text-ink",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
            <Dropdown>
              <DropdownTrigger asChild>
                <Button variant="ghost" size="sm" className="ml-auto">
                  <Columns3 /> Columns
                </Button>
              </DropdownTrigger>
              <DropdownContent className="scrollbar-thin max-h-[60vh] w-72 overflow-y-auto">
                <DropdownLabel>Show columns ({cols.length} of 38)</DropdownLabel>
                <DropdownItem
                  onSelect={(e) => {
                    e.preventDefault();
                    setColumns({ keys: DEFAULT_COLUMNS });
                  }}
                >
                  Reset to default
                </DropdownItem>
                <DropdownItem
                  onSelect={(e) => {
                    e.preventDefault();
                    setColumns({ keys: FIELDS.map((f) => f.key) });
                  }}
                >
                  Show all 38
                </DropdownItem>
                <DropdownSeparator />
                {FIELDS.map((f) => (
                  <DropdownCheckboxItem
                    key={f.key}
                    checked={cols.includes(f.key)}
                    onCheckedChange={(on) =>
                      setColumns(({ keys }) => ({
                        keys: on
                          ? FIELDS.map((x) => x.key).filter((k) => keys.includes(k) || k === f.key)
                          : keys.filter((k) => k !== f.key),
                      }))
                    }
                  >
                    <span className="flex-1">{f.label}</span>
                    <span className="text-xs text-ink-3">{f.col}</span>
                  </DropdownCheckboxItem>
                ))}
              </DropdownContent>
            </Dropdown>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <MultiSelect
              label="Status"
              options={facet((c) => c.caseStatus)}
              selected={filters.status}
              onChange={(v) => set("status", v)}
            />
            <MultiSelect
              label="State"
              options={facet((c) => c.state)}
              selected={filters.state}
              onChange={(v) => set("state", v)}
            />
            <MultiSelect
              label="Notice type"
              options={facet((c) => c.noticeType)}
              selected={filters.noticeType}
              onChange={(v) => set("noticeType", v)}
            />
            <MultiSelect
              label="Year"
              options={facet((c) => c.year).sort((a, b) => b.value.localeCompare(a.value))}
              selected={filters.year}
              onChange={(v) => set("year", v)}
            />
            <MultiSelect label="ZSM" options={facet((c) => c.zsmName)} selected={filters.zsm} onChange={(v) => set("zsm", v)} />
            <MultiSelect
              label="Advocate"
              options={facet((c) => c.advocateName)}
              selected={filters.advocate}
              onChange={(v) => set("advocate", v)}
            />
            {activeFilterCount > 0 && (
              <button
                onClick={() => setFilters({ ...EMPTY_FILTERS, q: filters.q })}
                className="h-8 rounded-lg px-2 text-[13px] font-medium text-ink-2 hover:text-ink"
              >
                Clear filters
              </button>
            )}
            <span className="ml-auto text-[13px] text-ink-3 tabular">
              {filtered.length === all.length ? plural(all.length, "case") : `${filtered.length} of ${all.length}`}
            </span>
          </div>
        </div>

        {/* Bulk actions */}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-manila-soft/50 px-4 py-2 text-sm">
            <span className="font-medium">
              {selected.size > 1 && selected.size === all.length
                ? `All ${all.length} cases selected`
                : `${plural(selected.size, "case")} selected`}
            </span>
            {!allFilteredSelected && (
              <button
                onClick={() => setSelected(new Set(filtered.map((c) => c.id)))}
                className="text-[13px] font-semibold text-pending hover:underline"
              >
                Select all {filtered.length}
                {filtered.length < all.length ? " matching" : ""} cases
              </button>
            )}
            <Button size="sm" variant="secondary" onClick={() => exportRows([...selected])}>
              <Download /> Export
            </Button>
            <Button size="sm" variant="danger-ghost" onClick={() => deleteIds([...selected])}>
              <Trash2 /> Delete
            </Button>
            <button onClick={() => setSelected(new Set())} className="ml-auto text-[13px] text-ink-2 hover:text-ink">
              Clear selection
            </button>
          </div>
        )}

        {/* Table */}
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left">
                <th className="sticky left-0 z-10 w-10 border-b border-line bg-surface-2 py-2.5 pl-4 pr-2">
                  <Checkbox
                    aria-label="Select all on this page"
                    checked={allVisibleSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={(on) =>
                      setSelected((s) => {
                        const n = new Set(s);
                        visible.forEach((c) => (on ? n.add(c.id) : n.delete(c.id)));
                        return n;
                      })
                    }
                  />
                </th>
                {cols.map((k) => {
                  const f = FIELD_BY_KEY[k];
                  const active = sort.key === k;
                  return (
                    <th
                      key={k}
                      className="whitespace-nowrap border-b border-line bg-surface-2 px-3 py-2.5 font-medium text-ink-2"
                    >
                      <button
                        onClick={() => toggleSort(k)}
                        className="inline-flex items-center gap-1 text-[13px] hover:text-ink"
                        title={`Excel column ${f.col}: ${f.excel}`}
                      >
                        {f.label}
                        {active ? (
                          sort.dir === "asc" ? (
                            <ArrowUp className="size-3.5" />
                          ) : (
                            <ArrowDown className="size-3.5" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-30" />
                        )}
                      </button>
                    </th>
                  );
                })}
                <th className="w-12 border-b border-line bg-surface-2" />
              </tr>
            </thead>
            <tbody>
              {isLoading &&
                Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    <td colSpan={cols.length + 2} className="border-b border-line px-4 py-3.5">
                      <div className="h-4 animate-pulse rounded bg-surface-3" style={{ width: `${70 - i * 6}%` }} />
                    </td>
                  </tr>
                ))}
              {error && (
                <tr>
                  <td colSpan={cols.length + 2} className="px-4 py-10 text-center text-sm text-critical">
                    {error.message}
                  </td>
                </tr>
              )}
              {!isLoading && !error && visible.length === 0 && (
                <tr>
                  <td colSpan={cols.length + 2} className="px-4 py-16 text-center">
                    <FolderOpen className="mx-auto mb-3 size-7 text-ink-3" />
                    {all.length === 0 ? (
                      <>
                        <p className="font-medium">No cases yet</p>
                        <p className="mt-1 text-sm text-ink-2">Add your first case, or import your Excel register.</p>
                        <div className="mt-4 flex justify-center gap-2">
                          <Button variant="secondary" onClick={() => setImportOpen(true)}>
                            <Upload /> Import Excel
                          </Button>
                          <Button asChild variant="primary">
                            <Link href="/cases/new">
                              <Plus /> Add case
                            </Link>
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="font-medium">No cases match these filters</p>
                        <button
                          onClick={() => setFilters(EMPTY_FILTERS)}
                          className="mt-2 text-sm font-medium text-pending hover:underline"
                        >
                          Clear search and filters
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              )}
              {visible.map((c) => {
                const isSel = selected.has(c.id);
                return (
                  <tr
                    key={c.id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("button,a,[role=checkbox],[role=menuitem]")) return;
                      router.push(`/cases/${c.id}`);
                    }}
                    className={cn("group cursor-pointer transition-colors", isSel ? "bg-manila-soft/40" : "hover:bg-surface-2")}
                  >
                    <td
                      className={cn(
                        "sticky left-0 z-[1] border-b border-line py-3 pl-4 pr-2",
                        isSel ? "bg-manila-soft/40" : "bg-surface group-hover:bg-surface-2",
                      )}
                    >
                      <Checkbox
                        aria-label={`Select ${c.caseNo ?? c.customerName ?? c.id}`}
                        checked={isSel}
                        onCheckedChange={(on) =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (on) n.add(c.id);
                            else n.delete(c.id);
                            return n;
                          })
                        }
                      />
                    </td>
                    {cols.map((k) => (
                      <td key={k} className="whitespace-nowrap border-b border-line px-3 py-3 align-middle">
                        <Cell c={c} k={k} />
                      </td>
                    ))}
                    <td className="border-b border-line pr-3 text-right">
                      <Dropdown>
                        <DropdownTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label="Case actions">
                            <Ellipsis />
                          </Button>
                        </DropdownTrigger>
                        <DropdownContent>
                          <DropdownItem onSelect={() => router.push(`/cases/${c.id}`)}>
                            <Eye /> View
                          </DropdownItem>
                          <DropdownItem onSelect={() => router.push(`/cases/${c.id}/edit`)}>
                            <Pencil /> Edit
                          </DropdownItem>
                          <DropdownSeparator />
                          <DropdownItem danger onSelect={() => deleteIds([c.id])}>
                            <Trash2 /> Delete
                          </DropdownItem>
                        </DropdownContent>
                      </Dropdown>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-ink-2">
            <label className="flex items-center gap-2">
              Rows per page
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(0);
                }}
                className="h-8 rounded-lg border border-line-2 bg-surface px-2 text-[13px] focus:outline-none"
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <span className="tabular">
                {safePage * pageSize + 1}–{Math.min(filtered.length, (safePage + 1) * pageSize)} of {filtered.length}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={safePage === 0}
                onClick={() => setPage(safePage - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={safePage >= pages - 1}
                onClick={() => setPage(safePage + 1)}
                aria-label="Next page"
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </Panel>

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </>
  );
}
