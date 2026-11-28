import type { NextRequest } from "next/server";
import { handle } from "@/lib/server/http";
import { createCase, deleteCases, listCases } from "@/lib/server/cases";

export async function GET() {
  return handle(async () => ({ cases: await listCases() }));
}

export async function POST(request: NextRequest) {
  return handle(async () => {
    const body = await request.json();
    return { case: await createCase(body ?? {}) };
  });
}

/** Bulk delete: { ids: number[] } */
export async function DELETE(request: NextRequest) {
  return handle(async () => {
    const body = (await request.json().catch(() => ({}))) as { ids?: unknown[] };
    const ids = (body.ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0);
    return { deleted: await deleteCases(ids) };
  });
}
