import { NextResponse } from "next/server";
import { getDb, toObjectId } from "@/lib/server/db";
import { bad, requireAdmin } from "@/lib/server/auth";
import { parseInvoice } from "@/lib/server/parse";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Invoice not found", 404);
  const db = await getDb();
  const invoice = await db.collection("invoices").findOne({ _id: id });
  if (!invoice) return bad("Invoice not found", 404);
  const customer = await db.collection("customers").findOne({ _id: invoice.customerId });
  return NextResponse.json({ invoice: { ...invoice, customer } });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Invoice not found", 404);
  const parsed = parseInvoice(await req.json().catch(() => ({})));
  if (parsed.error) return bad(parsed.error);
  const res = await (await getDb())
    .collection("invoices")
    .findOneAndUpdate({ _id: id }, { $set: { ...parsed.data, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!res) return bad("Invoice not found", 404);
  return NextResponse.json({ invoice: res });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Invoice not found", 404);
  const { deletedCount } = await (await getDb()).collection("invoices").deleteOne({ _id: id });
  if (!deletedCount) return bad("Invoice not found", 404);
  return NextResponse.json({ ok: true });
}
