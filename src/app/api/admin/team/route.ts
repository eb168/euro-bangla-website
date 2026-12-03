import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/server/db";
import { AdminDoc, BCRYPT_COST, bad, isEmail, passwordProblem, requireAdmin, str } from "@/lib/server/auth";

const project = { passwordHash: 0 } as const;

// Any admin may list the team (used for the VENDEUR dropdown); only the super admin may change it.
export async function GET() {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const list = await (await getDb())
    .collection<AdminDoc>("admins")
    .find({}, { projection: project })
    .sort({ role: -1, createdAt: 1 })
    .toArray();
  return NextResponse.json({ team: list });
}

export async function POST(req: Request) {
  const g = await requireAdmin("superadmin");
  if (g.error) return g.error;
  const b = await req.json().catch(() => ({}));
  const name = str(b.name, 100);
  const email = str(b.email, 200).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  if (!name) return bad("Name is required");
  if (!isEmail(email)) return bad("A valid email is required");
  const pwErr = passwordProblem(password);
  if (pwErr) return bad(pwErr);

  const admins = (await getDb()).collection<AdminDoc>("admins");
  if (await admins.findOne({ email })) return bad("An admin with this email already exists", 409);
  const now = new Date();
  const doc: AdminDoc = {
    name,
    email,
    passwordHash: await bcrypt.hash(password, BCRYPT_COST),
    role: "admin",
    active: b.active !== false,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await admins.insertOne(doc);
  const { passwordHash: _, ...safe } = doc;
  return NextResponse.json({ member: { ...safe, _id: insertedId } }, { status: 201 });
}
