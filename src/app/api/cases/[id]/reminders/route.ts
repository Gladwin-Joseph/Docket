import type { NextRequest } from "next/server";
import { handle, idFrom, NotFound } from "@/lib/server/http";
import { setCaseReminderDays } from "@/lib/server/cases";

type Ctx = { params: Promise<{ id: string }> };

/** { days: number[] } to customise, or { days: null } to use the default. */
export async function PUT(request: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const id = idFrom((await params).id);
    const body = (await request.json().catch(() => ({}))) as { days?: unknown };
    const c = await setCaseReminderDays(id, body.days ?? null);
    if (!c) throw new NotFound();
    return { case: c };
  });
}
