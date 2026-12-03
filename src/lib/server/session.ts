// Edge-safe JWT helpers (used by middleware and route handlers).
// The JWT only proves "this cookie was issued by us". Every API call also checks the
// session id (sid) against the DB, so logout / password change / disabling an admin
// revokes the token immediately even though it has not expired yet.
import { SignJWT, jwtVerify } from "jose";

const SECURE = process.env.NODE_ENV === "production";
// "__Host-" makes the browser refuse the cookie unless it is Secure, host-only and path=/.
export const SESSION_COOKIE = SECURE ? "__Host-eb_admin" : "eb_admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours

const ISSUER = "eurobangla-admin";
const AUDIENCE = "eurobangla-admin-portal";

export type Role = "superadmin" | "admin";
export type SessionPayload = { sub: string; sid: string; email: string; name: string; role: Role };

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set in .env (at least 32 characters)");
  return new TextEncoder().encode(s);
}

export const cookieOptions = {
  httpOnly: true,
  secure: SECURE,
  sameSite: "strict" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};

export async function signSession(p: SessionPayload): Promise<string> {
  return new SignJWT({ sid: p.sid, email: p.email, name: p.name, role: p.role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(p.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifySession(token?: string): Promise<SessionPayload | null> {
  if (!token || token.length > 2048) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), {
      algorithms: ["HS256"], // never accept "none" or asymmetric-confusion tokens
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") return null;
    return {
      sub: payload.sub,
      sid: payload.sid,
      email: String(payload.email),
      name: String(payload.name),
      role: payload.role === "superadmin" ? "superadmin" : "admin",
    };
  } catch {
    return null;
  }
}
