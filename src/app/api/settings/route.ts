import type { NextRequest } from "next/server";
import { handle } from "@/lib/server/http";
import { getSettings, updateSettings } from "@/lib/server/cases";

export async function GET() {
  return handle(async () => ({ settings: await getSettings() }));
}

export async function PUT(request: NextRequest) {
  return handle(async () => {
    const body = await request.json();
    return { settings: await updateSettings(body ?? {}) };
  });
}
