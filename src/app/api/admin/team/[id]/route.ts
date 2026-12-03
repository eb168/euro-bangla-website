import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb, toObjectId } from "@/lib/server/db";
import { AdminDoc, BCRYPT_COST, bad, isEmail, passwordProblem, requireAdmin, revokeSessions, str, superAdminFromEnv } from "@/lib/server/auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const g = await requireAdmin("superadmin");
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Invalid id", 404);

  const admins = (await getDb()).collection<AdminDoc>("admins");
  const target = await admins.findOne({ _id: id });
  if (!target) return bad("Admin not found", 404);

  const b = await req.json().catch(() => ({}));
  if (target.role === "superadmin" && superAdminFromEnv() && (b.email !== undefined && str(b.email).toLowerCase() !== target.email || b.password))
    return bad("The super admin's email and password are set in the .env file");
  const set: Partial<AdminDoc> = { updatedAt: new Date() };
  if (b.name !== undefined) {
    if (!str(b.name)) return bad("Name is required");
    set.name = str(b.name, 100);
  }
  if (b.email !== undefined) {
    const email = str(b.email, 200).toLowerCase();
    if (!isEmail(email)) return bad("A valid email is required");
    if (await admins.findOne({ email, _id: { $ne: id } })) return bad("Another admin already uses this email", 409);
    set.email = email;
  }
  let revoke = false;
  if (b.password) {
    const pwErr = typeof b.password === "string" ? passwordProblem(b.password) : "Invalid password";
    if (pwErr) return bad(pwErr);
    set.passwordHash = await bcrypt.hash(b.password, BCRYPT_COST);
    revoke = true;
  }
  if (b.active !== undefined) {
    if (target.role === "superadmin" && b.active !== true) return bad("The super admin cannot be deactivated");
    set.active = b.active === true;
    if (!set.active) revoke = true;
  }
  await admins.updateOne({ _id: id }, { $set: set });
  // Password changed or account disabled: log that admin out on every device
  // (keeping the caller's own current session when they change their own password).
  if (revoke) await revokeSessions(id, String(id) === g.session.sub ? g.session.sid : undefined);
  const member = await admins.findOne({ _id: id }, { projection: { passwordHash: 0 } });
  return NextResponse.json({ member });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const g = await requireAdmin("superadmin");
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Invalid id", 404);
  const admins = (await getDb()).collection<AdminDoc>("admins");
  const target = await admins.findOne({ _id: id });
  if (!target) return bad("Admin not found", 404);
  if (target.role === "superadmin") return bad("The super admin cannot be deleted");
  await admins.deleteOne({ _id: id });
  await revokeSessions(id);
  return NextResponse.json({ ok: true });
}
