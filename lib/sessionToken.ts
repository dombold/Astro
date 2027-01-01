// Signed session token: "<userId>.<sessionVersion>.<expiresAtSeconds>.<hmac>".
// No Next.js imports so it can be used from proxy.ts and server code alike.
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "astro_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 60; // 60 days

function hmac(value: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be set (at least 32 characters)");
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function createToken(userId: string, version: number, nowSeconds: number): string {
  const body = `${userId}.${version}.${nowSeconds + SESSION_MAX_AGE_SECONDS}`;
  return `${body}.${hmac(body)}`;
}

/** The version must still be checked against the database (see lib/session.ts). */
export function verifyToken(token: string | undefined, nowSeconds: number): { userId: string; version: number } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, version, exp, sig] = parts;
  if (!safeEqual(sig, hmac(`${userId}.${version}.${exp}`))) return null;
  if (!/^\d+$/.test(version) || !/^\d+$/.test(exp) || Number(exp) < nowSeconds) return null;
  return { userId, version: Number(version) };
}
