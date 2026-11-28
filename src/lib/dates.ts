import { addDays, differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

/** All dates are stored as ISO calendar dates: "YYYY-MM-DD". */

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function isoToDate(iso: string): Date {
  return parseISO(iso);
}

export function addDaysISO(iso: string, days: number): string {
  return toISODate(addDays(parseISO(iso), days));
}

export function daysBetween(fromISO: string, toISO: string): number {
  return differenceInCalendarDays(parseISO(toISO), parseISO(fromISO));
}

export function isISODate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && isValid(parseISO(v));
}

/** 13 Jul 2022 */
export function fmtDate(iso: string | null | undefined, pattern = "d MMM yyyy"): string {
  if (!iso || !isISODate(iso)) return iso ?? "";
  return format(parseISO(iso), pattern);
}

/** 13/07/2022 — the style used in your sheet's "Prev hg dates" column. */
export function fmtDMY(iso: string): string {
  if (!isISODate(iso)) return iso;
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function validYMD(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return toISODate(dt);
}

/**
 * Parse a date typed by a person or read from Excel.
 * Accepts Date objects, Excel serial numbers, DD/MM/YYYY, DD-MM-YYYY,
 * DD.MM.YYYY, YYYY-MM-DD and "13 Jul 2022".
 */
export function parseFlexibleDate(input: unknown): string | null {
  if (input === null || input === undefined || input === "") return null;

  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    // Excel dates arrive as UTC midnight.
    return validYMD(input.getUTCFullYear(), input.getUTCMonth() + 1, input.getUTCDate());
  }

  if (typeof input === "number") {
    if (input > 20000 && input < 80000) {
      const ms = Math.round((input - 25569) * 86400 * 1000);
      const d = new Date(ms);
      return validYMD(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    return null;
  }

  const s = String(input).trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return validYMD(+m[1], +m[2], +m[3]);

  m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (m) return validYMD(+m[3], +m[2], +m[1]);

  m = s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,9})[\s\-,]+(\d{2,4})$/);
  if (m) {
    const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const idx = months.indexOf(m[2].slice(0, 3).toLowerCase());
    if (idx >= 0) return validYMD(+m[3], idx + 1, +m[1]);
  }

  return null;
}

/**
 * Split the "Prev hg dates" text ("23/04/2021, 16/06/2021, ") into entries.
 * Dates become ISO; anything that isn't a date is kept as written.
 */
export function parseDateList(input: unknown): string[] {
  if (input === null || input === undefined) return [];
  if (input instanceof Date) {
    const d = parseFlexibleDate(input);
    return d ? [d] : [];
  }
  return String(input)
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => parseFlexibleDate(p) ?? p);
}

export function sortDateList(list: string[]): string[] {
  const dates = list.filter(isISODate).sort();
  const other = list.filter((x) => !isISODate(x));
  return [...dates, ...other];
}

export function relativeDays(iso: string, today = todayISO()): string {
  const n = daysBetween(today, iso);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  if (n > 0) return `In ${n} days`;
  return `${Math.abs(n)} days ago`;
}
