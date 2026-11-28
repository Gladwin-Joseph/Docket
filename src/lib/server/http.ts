import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { ValidationError } from "./cases";

/** Every API handler goes through this: checks the session and turns errors into JSON. */
export async function handle<T>(fn: () => Promise<T>): Promise<Response> {
  const jar = await cookies();
  const session = await verifySessionToken(jar.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "Sign in to continue" }, { status: 401 });
  try {
    const result = await fn();
    if (result instanceof Response) return result;
    return NextResponse.json(result ?? { ok: true });
  } catch (e) {
    if (e instanceof ValidationError) {
      return NextResponse.json({ error: e.message, fields: e.errors }, { status: 422 });
    }
    if (e instanceof NotFound) return NextResponse.json({ error: e.message }, { status: 404 });
    console.error(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Something went wrong" }, { status: 500 });
  }
}

export class NotFound extends Error {
  constructor(what = "Case") {
    super(`${what} not found. It may have been deleted.`);
  }
}

export function idFrom(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new NotFound();
  return id;
}
