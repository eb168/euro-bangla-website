import { NextResponse } from "next/server";
import { getDb, toObjectId } from "@/lib/server/db";
import { bad, requireAdmin } from "@/lib/server/auth";
import { parseCustomer } from "@/lib/server/parse";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Customer not found", 404);
  const db = await getDb();
  const customer = await db.collection("customers").findOne({ _id: id });
  if (!customer) return bad("Customer not found", 404);
  const invoices = await db.collection("invoices").find({ customerId: id }).sort({ createdAt: -1 }).toArray();
  return NextResponse.json({ customer, invoices });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Customer not found", 404);
  const parsed = parseCustomer(await req.json().catch(() => ({})));
  if (parsed.error) return bad(parsed.error);
  const res = await (await getDb())
    .collection("customers")
    .findOneAndUpdate({ _id: id }, { $set: { ...parsed.data, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!res) return bad("Customer not found", 404);
  return NextResponse.json({ customer: res });
}

/** Deleting a customer also deletes all of their invoices. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Customer not found", 404);
  const db = await getDb();
  const { deletedCount } = await db.collection("customers").deleteOne({ _id: id });
  if (!deletedCount) return bad("Customer not found", 404);
  const inv = await db.collection("invoices").deleteMany({ customerId: id });
  return NextResponse.json({ ok: true, invoicesDeleted: inv.deletedCount });
}
