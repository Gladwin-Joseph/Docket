import type { NextRequest } from "next/server";
import { handle, idFrom, NotFound } from "@/lib/server/http";
import { caseActivity, deleteCases, getCase, updateCase } from "@/lib/server/cases";
import { getReminders } from "@/lib/server/reminders";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const id = idFrom((await params).id);
    const c = await getCase(id);
    if (!c) throw new NotFound();
    const [activity, reminders] = await Promise.all([caseActivity(id), getReminders()]);
    return { case: c, activity, reminders: reminders.filter((r) => r.caseId === id) };
  });
}

export async function PUT(request: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const id = idFrom((await params).id);
    const body = await request.json();
    const c = await updateCase(id, body ?? {});
    if (!c) throw new NotFound();
    return { case: c };
  });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const id = idFrom((await params).id);
    const n = await deleteCases([id]);
    if (!n) throw new NotFound();
    return { deleted: n };
  });
}
