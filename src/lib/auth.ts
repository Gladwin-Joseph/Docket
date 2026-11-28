import { SignJWT, jwtVerify } from "jose";

/**
 * Dummy admin sign-in. Credentials come from .env (see .env.example) and
 * fall back to admin / admin123 on your own computer. Replace this with
 * email sign-in later.
 *
 * Online (on Vercel) there are no fallbacks: AUTH_SECRET and ADMIN_PASSWORD
 * must be set, so the site never runs with the demo password.
 */

export const SESSION_COOKIE = "docket_session";
export const SESSION_DAYS = 7;

const isDeployed = () => Boolean(process.env.VERCEL);

/** Explains what's missing when the site is online without its settings, otherwise null. */
export function configProblem(): string | null {
  if (!isDeployed()) return null;
  const missing: string[] = [];
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) missing.push("AUTH_SECRET (at least 32 characters)");
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === "admin123") missing.push("ADMIN_PASSWORD (not admin123)");
  return missing.length
    ? `This site isn't set up yet. In Vercel, add ${missing.join(" and ")} under Settings > Environment Variables, then redeploy.`
    : null;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (isDeployed()) throw new Error(configProblem() ?? "AUTH_SECRET is not set");
    return new TextEncoder().encode("docket-local-dev-secret-change-me-in-env-file");
  }
  return new TextEncoder().encode(s);
}

export function adminCredentials() {
  return {
    username: process.env.ADMIN_USERNAME || "admin",
    password: process.env.ADMIN_PASSWORD || "admin123",
  };
}

export async function createSessionToken(username: string) {
  return new SignJWT({ sub: username, role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySessionToken(token: string | undefined | null) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { username: String(payload.sub ?? ""), role: String(payload.role ?? "") };
  } catch {
    return null;
  }
}
