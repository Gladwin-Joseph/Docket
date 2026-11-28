import "server-only";
import ExcelJS from "exceljs";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { FIELDS, type CaseFieldKey, type CaseRecord } from "@/lib/fields";
import { fmtDMY, isISODate } from "@/lib/dates";
import { listCases, rowToRecord, sanitizeValues } from "./cases";

/* ---------------- Export ---------------- */

function isoToExcelDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export async function buildWorkbook(rows: CaseRecord[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Docket";
  const ws = wb.addWorksheet("Sheet1");

  ws.columns = FIELDS.map((f) => ({
    header: f.excel,
    key: f.key,
    width: f.type === "longtext" ? 40 : f.wide ? 30 : f.type === "date" ? 13 : 16,
  }));

  const header = ws.getRow(1);
  header.height = 75;
  header.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 11, bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB4C6E7" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  for (const c of rows) {
    const values: Record<string, unknown> = {};
    for (const f of FIELDS) {
      const v = c[f.key as CaseFieldKey];
      if (v === null || v === undefined || v === "") continue;
      if (f.type === "date" && typeof v === "string" && isISODate(v)) values[f.key] = isoToExcelDate(v);
      else if (f.type === "dates") {
        const list = v as string[];
        if (list.length) values[f.key] = list.map((x) => (isISODate(x) ? fmtDMY(x) : x)).join(", ");
      } else values[f.key] = v;
    }
    const row = ws.addRow(values);
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cell.font = { name: "Calibri", size: 11 };
      cell.alignment = { vertical: "top", wrapText: true };
      if (FIELDS[col - 1]?.type === "date") cell.numFmt = "mm-dd-yy";
      if (FIELDS[col - 1]?.key === "year") cell.numFmt = "0";
    });
  }

  ws.views = [{ state: "frozen", ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export async function exportCases(ids?: number[]): Promise<Buffer> {
  let rows = await listCases();
  if (ids && ids.length) {
    const set = new Set(ids);
    rows = rows.filter((r) => set.has(r.id));
  }
  // Export in SR order, like a register.
  rows.sort((a, b) => (a.sr ?? Infinity) - (b.sr ?? Infinity) || a.id - b.id);
  return buildWorkbook(rows);
}

/* ---------------- Import ---------------- */

function norm(s: string) {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

function cellValue(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v === "object") {
    if ("richText" in v && Array.isArray(v.richText)) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return cellValue(v.result as ExcelJS.CellValue);
    if ("text" in v) return (v as { text: string }).text;
    if ("error" in v) return null;
  }
  return String(v);
}

export interface ImportSummary {
  totalRows: number;
  toCreate: number;
  toUpdate: number;
  skippedEmpty: number;
  matchedColumns: number;
  unknownColumns: string[];
  missingColumns: string[];
  warnings: string[];
}

interface ParsedRow {
  rowNumber: number;
  values: Record<string, unknown>;
}

async function parse(buffer: ArrayBuffer): Promise<{ rows: ParsedRow[]; summary: Omit<ImportSummary, "toCreate" | "toUpdate"> }> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("The file has no worksheets");

  // Find the header row: the first row in the top 10 that has "Case Status" or "SR".
  let headerRowNo = 1;
  for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
    const texts: string[] = [];
    ws.getRow(r).eachCell((c) => texts.push(norm(String(cellValue(c.value) ?? ""))));
    if (texts.includes("case status") || texts.includes("sr")) {
      headerRowNo = r;
      break;
    }
  }

  const byHeader = new Map<string, CaseFieldKey[]>();
  for (const f of FIELDS) {
    for (const name of [f.excel, f.label]) {
      const k = norm(name);
      const list = byHeader.get(k) ?? [];
      if (!list.includes(f.key)) list.push(f.key);
      byHeader.set(k, list);
    }
  }

  const colMap = new Map<number, CaseFieldKey>();
  const used = new Set<CaseFieldKey>();
  const unknown: string[] = [];
  ws.getRow(headerRowNo).eachCell((cell, col) => {
    const text = String(cellValue(cell.value) ?? "").trim();
    if (!text) return;
    const candidates = byHeader.get(norm(text)) ?? [];
    // Duplicate headers ("Notice Type" twice): first goes to J, second to N.
    const key = candidates.find((k) => !used.has(k));
    if (key) {
      colMap.set(col, key);
      used.add(key);
    } else unknown.push(text);
  });

  const missing = FIELDS.filter((f) => !used.has(f.key)).map((f) => f.excel);
  const rows: ParsedRow[] = [];
  let skippedEmpty = 0;
  const warnings: string[] = [];

  for (let r = headerRowNo + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const values: Record<string, unknown> = {};
    let any = false;
    for (const [col, key] of colMap) {
      const v = cellValue(row.getCell(col).value);
      if (v !== null && v !== "") any = true;
      values[key] = v;
    }
    if (!any) {
      skippedEmpty++;
      continue;
    }
    rows.push({ rowNumber: r, values });
  }

  return {
    rows,
    summary: {
      totalRows: rows.length,
      skippedEmpty,
      matchedColumns: colMap.size,
      unknownColumns: unknown,
      missingColumns: missing,
      warnings,
    },
  };
}

export async function importWorkbook(
  buffer: ArrayBuffer,
  { dryRun, mode }: { dryRun: boolean; mode: "upsert" | "append" },
): Promise<ImportSummary> {
  const { rows, summary } = await parse(buffer);
  if (summary.matchedColumns === 0) {
    throw new Error("No matching columns found. The first row should have your headers, like SR, Case Status and Case No.");
  }

  const existing = await listCases();
  const bySr = new Map(existing.filter((c) => c.sr != null).map((c) => [c.sr as number, c]));
  const byCaseNo = new Map(existing.filter((c) => c.caseNo).map((c) => [norm(c.caseNo as string), c]));

  const db = await getDb();
  const now = new Date().toISOString();
  let toCreate = 0;
  let toUpdate = 0;
  const warnings = [...summary.warnings];

  for (const r of rows) {
    const { values, errors } = sanitizeValues(r.values, { strict: true });
    if (Object.keys(errors).length) {
      // Keep the row, but drop the values we couldn't read.
      const cleaned = sanitizeValues(r.values, { strict: false }).values;
      Object.assign(values, cleaned);
      if (warnings.length < 20) warnings.push(`Row ${r.rowNumber}: ${Object.values(errors).join("; ")} (left blank)`);
    }

    let match: CaseRecord | undefined;
    if (mode === "upsert") {
      if (values.sr != null) match = bySr.get(values.sr as number);
      if (!match && values.caseNo) match = byCaseNo.get(norm(values.caseNo as string));
    }

    if (match) {
      toUpdate++;
      if (!dryRun) {
        await db
          .update(schema.cases)
          .set({ ...(values as Record<string, unknown>), updatedAt: now })
          .where(eq(schema.cases.id, match.id));
      }
    } else {
      toCreate++;
      if (!dryRun) {
        const [row] = await db
          .insert(schema.cases)
          .values({
            ...(values as Record<string, unknown>),
            prevHearingDates: (values.prevHearingDates as string[]) ?? [],
            createdAt: now,
            updatedAt: now,
          })
          .returning();
        const rec = rowToRecord(row);
        if (rec.sr != null) bySr.set(rec.sr, rec);
        if (rec.caseNo) byCaseNo.set(norm(rec.caseNo), rec);
      }
    }
  }

  if (!dryRun) {
    await db.insert(schema.activity).values({
      action: "imported",
      detail: `Imported Excel: ${toCreate} added, ${toUpdate} updated`,
      at: now,
    });
  }

  return { ...summary, toCreate, toUpdate, warnings };
}
