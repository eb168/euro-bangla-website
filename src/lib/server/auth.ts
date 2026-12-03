import "server-only";
import { randomBytes } from "crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import type { ObjectId } from "mongodb";
import { getDb, toObjectId } from "./db";
import { SESSION_COOKIE, SESSION_MAX_AGE, SessionPayload, verifySession } from "./session";

export const BCRYPT_COST = 12;
export const MIN_PASSWORD = 10;

export type AdminDoc = {
  _id?: ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: "superadmin" | "admin";
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionDoc = {
  _id: string; // random session id (sid)
  adminId: ObjectId;
  createdAt: Date;
  expiresAt: Date;
  ip: string;
  userAgent: string;
};

export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters`;
  if (pw.length > 128) return "Password is too long";
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return "Password must contain letters and numbers";
  return null;
}

/** True when the super admin's email/password come from .env (then they can't be edited in the UI). */
export const superAdminFromEnv = () => !!(process.env.SUPER_ADMIN_EMAIL && process.env.SUPER_ADMIN_PASSWORD);

/**
 * Keeps the super admin in the DB in sync with SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD in .env.
 * Creates it if missing; if the .env values changed, updates the DB and logs out old sessions.
 */
let superAdminSynced = false; // per warm instance: env values can only change on redeploy

export async function ensureSuperAdmin() {
  const email = process.env.SUPER_ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!email || !password || superAdminSynced) return;
  await syncSuperAdmin(email, password);
  superAdminSynced = true;
}

async function syncSuperAdmin(email: string, password: string) {
  if (passwordProblem(password)) throw new Error(`SUPER_ADMIN_PASSWORD in .env is too weak: ${passwordProblem(password)}`);
  const admins = (await getDb()).collection<AdminDoc>("admins");
  const now = new Date();
  const existing = await admins.findOne({ role: "superadmin" });
  if (existing) {
    const sameEmail = existing.email === email;
    const samePassword = await bcrypt.compare(password, existing.passwordHash);
    if (sameEmail && samePassword && existing.active) return;
    if (!sameEmail) await admins.deleteOne({ email, role: { $ne: "superadmin" } }); // free the email if a regular admin had it
    await admins.updateOne(
      { _id: existing._id },
      { $set: { email, active: true, updatedAt: now, ...(samePassword ? {} : { passwordHash: await bcrypt.hash(password, BCRYPT_COST) }) } }
    );
    await revokeSessions(existing._id!);
    return;
  }
  await admins.updateOne(
    { email },
    {
      $set: { role: "superadmin", active: true, updatedAt: now, passwordHash: await bcrypt.hash(password, BCRYPT_COST) },
      $setOnInsert: { name: "Super Admin", email, createdAt: now },
    },
    { upsert: true }
  );
}

export async function clientInfo() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return { ip: ip.slice(0, 64), userAgent: (h.get("user-agent") || "").slice(0, 300) };
}

export async function createSession(adminId: ObjectId): Promise<string> {
  const sid = randomBytes(32).toString("base64url");
  const now = new Date();
  await (await getDb()).collection<SessionDoc>("sessions").insertOne({
    _id: sid,
    adminId,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_MAX_AGE * 1000),
    ...(await clientInfo()),
  });
  return sid;
}

/** Revoke sessions of an admin (all of them, or all except `keepSid`). */
export async function revokeSessions(adminId: ObjectId, keepSid?: string) {
  const filter: Record<string, unknown> = { adminId };
  if (keepSid) filter._id = { $ne: keepSid };
  await (await getDb()).collection<SessionDoc>("sessions").deleteMany(filter);
}

/**
 * Current session: valid signed JWT + live session row in the DB + active admin account.
 * Any one missing → not logged in.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const id = toObjectId(s.sub);
  if (!id) return null;
  const db = await getDb();
  // Both lookups in parallel: one DB round trip instead of two.
  const [session, admin] = await Promise.all([
    db.collection<SessionDoc>("sessions").findOne({ _id: s.sid, adminId: id }, { projection: { expiresAt: 1 } }),
    db.collection<AdminDoc>("admins").findOne({ _id: id }, { projection: { passwordHash: 0 } }),
  ]);
  if (!session || session.expiresAt < new Date()) return null;
  if (!admin || !admin.active) return null;
  return { sub: s.sub, sid: s.sid, email: admin.email, name: admin.name, role: admin.role };
}

type Guard = { session: SessionPayload; error?: never } | { session?: never; error: NextResponse };

export async function requireAdmin(role?: "superadmin"): Promise<Guard> {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (role === "superadmin" && session.role !== "superadmin")
    return { error: NextResponse.json({ error: "Only the super admin can do this" }, { status: 403 }) };
  return { session };
}

export function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export const isEmail = (v: unknown) => typeof v === "string" && v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) && Math.abs(n) < 1e9 ? Math.round(n * 100) / 100 : 0;
};
export const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;
