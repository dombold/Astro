import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, createToken, verifyToken } from "@/lib/sessionToken";

export type Session = { userId: string; name: string };

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** The signed-in user, re-checked against the database on every call. */
export async function getSession(): Promise<Session | null> {
  const token = verifyToken((await cookies()).get(SESSION_COOKIE)?.value, nowSeconds());
  if (!token) return null;
  const user = await prisma.user.findUnique({
    where: { id: token.userId },
    select: { id: true, name: true, sessionVersion: true },
  });
  if (!user || user.sessionVersion !== token.version) return null;
  return { userId: user.id, name: user.name };
}

/** For pages and server actions. Route handlers use getSession and answer 401 themselves. */
export async function requireSession(): Promise<Session> {
  return (await getSession()) ?? redirect("/login");
}

/** Only callable from server actions / route handlers. */
export async function setSessionCookie(userId: string, version: number) {
  (await cookies()).set(SESSION_COOKIE, createToken(userId, version, nowSeconds()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}
