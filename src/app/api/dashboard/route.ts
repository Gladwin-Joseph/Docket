import { handle } from "@/lib/server/http";
import { getDashboard } from "@/lib/server/dashboard";

export async function GET() {
  return handle(async () => getDashboard());
}
