import type { NextRequest } from "next/server";
import { handle } from "@/lib/server/http";
import { applyReminderAction, getReminders, type ReminderAction } from "@/lib/server/reminders";

export async function GET() {
  return handle(async () => ({ reminders: await getReminders() }));
}

/** { keys: string[], action: "read" | "unread" | "dismiss" | "restore" | "snooze", days?: number } */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const body = (await request.json().catch(() => ({}))) as { keys?: string[]; action?: ReminderAction; days?: number };
    const actions: ReminderAction[] = ["read", "unread", "dismiss", "restore", "snooze"];
    if (!body.action || !actions.includes(body.action)) throw new Error("Unknown reminder action");
    await applyReminderAction((body.keys ?? []).map(String), body.action, Number(body.days ?? 1));
    return { ok: true };
  });
}
