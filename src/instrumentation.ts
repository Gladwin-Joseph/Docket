/**
 * Runs once when the server starts: creates and migrates the database early.
 * If the database isn't reachable yet, the site still starts; the next request
 * tries again and shows what is wrong.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { getDb } = await import("./db");
      await getDb();
    } catch (e) {
      console.error("[docket] Database not ready:", e instanceof Error ? e.message : e);
    }
  }
}
