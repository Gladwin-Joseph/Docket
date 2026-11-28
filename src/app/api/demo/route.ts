import { handle } from "@/lib/server/http";
import { addDemoCases, removeDemoCases } from "@/lib/server/cases";

export async function POST() {
  return handle(async () => ({ added: await addDemoCases() }));
}

export async function DELETE() {
  return handle(async () => ({ removed: await removeDemoCases() }));
}
