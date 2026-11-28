import type { NextRequest } from "next/server";
import { handle } from "@/lib/server/http";
import { exportCases } from "@/lib/server/excel";
import { todayISO } from "@/lib/dates";

async function respond(ids?: number[]) {
  const buf = await exportCases(ids);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="cases-${todayISO()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET() {
  return handle(() => respond());
}

/** { ids: number[] } exports just those cases (for example, the filtered table). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const body = (await request.json().catch(() => ({}))) as { ids?: unknown[] };
    const ids = (body.ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0);
    return respond(ids);
  });
}
