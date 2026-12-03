import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/server/session";

function secure(res: NextResponse) {
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "no-store, max-age=0");
  res.headers.set("X-Frame-Options", "DENY"); // no clickjacking via iframes
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "same-origin");
  return res;
}

/** Blocks cross-site requests that try to change data (CSRF), on top of SameSite=Strict cookies. */
function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ---- API: CSRF guard for anything that writes. Session is verified (with DB) inside each route.
  if (pathname.startsWith("/api/admin")) {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && !sameOrigin(req)) {
      return secure(NextResponse.json({ error: "Forbidden" }, { status: 403 }));
    }
    return secure(NextResponse.next());
  }

  // ---- Pages: redirect anyone without a signed session cookie to the login page.
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (pathname === "/admin/login") {
    return secure(session ? NextResponse.redirect(new URL("/admin", req.url)) : NextResponse.next());
  }
  if (!session) {
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("next", pathname);
    return secure(NextResponse.redirect(url));
  }
  if (pathname.startsWith("/admin/team") && session.role !== "superadmin") {
    return secure(NextResponse.redirect(new URL("/admin", req.url)));
  }
  return secure(NextResponse.next());
}

export const config = { matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"] };
