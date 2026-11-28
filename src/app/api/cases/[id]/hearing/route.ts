import type { NextRequest } from "next/server";
import { handle, idFrom, NotFound } from "@/lib/server/http";
import { recordHearing } from "@/lib/server/cases";

type Ctx = { params: Promise<{ id: string }> };

/** Move the case to its next hearing. The old date goes into "Prev hg dates". */
export async function POST(request: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const id = idFrom((await params).id);
    const body = await request.json();
    const c = await recordHearing(id, body ?? {});
    if (!c) throw new NotFound();
    return { case: c };
  });
}
