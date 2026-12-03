import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/server/db";
import { AdminDoc, bad, clientInfo, createSession, ensureSuperAdmin } from "@/lib/server/auth";
import { clearFailures, isLocked, recordFailure } from "@/lib/server/rateLimit";
import { SESSION_COOKIE, cookieOptions, signSession } from "@/lib/server/session";

// Compared against when the email does not exist, so a wrong email takes as long as a
// wrong password and response timing cannot reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password-dummy", 12);

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.toLowerCase().trim().slice(0, 200) : "";
  const password = typeof body.password === "string" ? body.password.slice(0, 128) : "";
  if (!email || !password) return bad("Email and password are required");

  const { ip } = await clientInfo();
  if (await isLocked(email, ip)) return bad("Too many failed attempts. Try again in 15 minutes.", 429);

  await ensureSuperAdmin();
  const admin = await (await getDb()).collection<AdminDoc>("admins").findOne({ email });
  const match = await bcrypt.compare(password, admin?.passwordHash || DUMMY_HASH);
  if (!admin || !match || !admin.active) {
    await recordFailure(email, ip);
    return bad("Invalid email or password", 401);
  }
  await clearFailures(email);

  const sid = await createSession(admin._id!);
  const token = await signSession({ sub: String(admin._id), sid, email: admin.email, name: admin.name, role: admin.role });
  const res = NextResponse.json({ ok: true, user: { name: admin.name, email: admin.email, role: admin.role } });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions);
  return res;
}
