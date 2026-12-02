import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDbPool, queryDb, executeDb } from "@/lib/db";

export const ADMIN_COOKIE_NAME = "az_admin_session";
export const DEFAULT_ADMIN_PASSWORD = "azrentaladmin";

function getSigningSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.DATABASE_URL ||
    process.env.DB_PASSWORD ||
    "az-rental-guy-jbone-ops-key-2026"
  );
}

export function createSessionToken(username: string = "admin", ttlMs = 24 * 60 * 60 * 1000): string {
  const payloadObj = {
    u: username,
    exp: Date.now() + ttlMs,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token || !token.includes(".")) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, providedSig] = parts;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(payload)
      .digest("base64url");

    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return false;
    }

    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded?.exp || Number(decoded.exp) < Date.now()) {
      return false;
    }
    return decoded.u === "admin";
  } catch {
    return false;
  }
}

/**
 * Verifies the incoming Next.js App Router request has a valid admin session cookie.
 */
export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    return false;
  }
}

/**
 * Helper for API route handlers: returns a 401 NextResponse if unauthenticated, otherwise null.
 */
export async function requireAdminSession(): Promise<NextResponse | null> {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { success: false, error: "Operator authentication required. Please sign in at /admin/login." },
      { status: 401 }
    );
  }
  return null;
}

/**
 * Reads active operator password from MariaDB app_settings.pin, treating legacy '1984' seed as default 'azrentaladmin'.
 */
export async function getActiveOperatorPassword(): Promise<string> {
  const pool = getDbPool();
  if (!pool) return process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;

  try {
    const rows = await queryDb<{ pin?: string }>(
      "SELECT pin FROM app_settings WHERE id = 'primary' LIMIT 1"
    );
    const dbPin = rows?.[0]?.pin?.trim();
    if (!dbPin || dbPin === "1984") {
      return process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
    }
    return dbPin;
  } catch {
    return process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  }
}

export async function updateOperatorPassword(newPassword: string): Promise<void> {
  const pool = getDbPool();
  if (!pool) return;

  await executeDb(
    `INSERT INTO app_settings (id, pin) VALUES ('primary', ?)
     ON DUPLICATE KEY UPDATE pin = VALUES(pin)`,
    [newPassword]
  );
}
