import type { NextRequest } from "next/server";
import { handle } from "@/lib/server/http";
import { importWorkbook } from "@/lib/server/excel";

/** multipart form: file, mode ("upsert" | "append"), dryRun ("1" to preview) */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("Choose an .xlsx file to import");
    if (!file.name.toLowerCase().endsWith(".xlsx"))
      throw new Error("Only .xlsx files can be imported. Save the sheet as Excel Workbook (.xlsx) first.");
    const mode = form.get("mode") === "append" ? "append" : "upsert";
    const dryRun = form.get("dryRun") === "1";
    return { summary: await importWorkbook(await file.arrayBuffer(), { dryRun, mode }) };
  });
}
