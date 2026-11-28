import { NextResponse, type NextRequest } from "next/server";
import { adminCredentials, configProblem, createSessionToken, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const problem = configProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { username?: string; password?: string };
  const creds = adminCredentials();
  const ok =
    typeof body.username === "string" &&
    typeof body.password === "string" &&
    body.username.trim().toLowerCase() === creds.username.toLowerCase() &&
    body.password === creds.password;

  if (!ok) {
    return NextResponse.json({ error: "That username and password don't match. Check them and try again." }, { status: 401 });
  }

  const token = await createSessionToken(creds.username);
  const res = NextResponse.json({ ok: true, username: creds.username });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return res;
}
