import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/sessionToken";

// Optimistic check only (signature + expiry). Every page, action and route handler
// re-checks the session against the database via lib/session.ts.
export function proxy(req: NextRequest) {
  const signedIn = verifyToken(req.cookies.get(SESSION_COOKIE)?.value, Math.floor(Date.now() / 1000)) !== null;
  if (signedIn || req.nextUrl.pathname === "/login") return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg$).*)"],
};
