import { NextResponse } from "next/server";
import { getDb, nextSequence, toObjectId } from "@/lib/server/db";
import { bad, requireAdmin } from "@/lib/server/auth";
import { parseInvoice } from "@/lib/server/parse";

const FIRST_INVOICE_NUMBER = Number(process.env.INVOICE_START_NUMBER) || 1001;

export async function GET(req: Request) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const url = new URL(req.url);
  const filter: Record<string, unknown> = {};
  const cid = url.searchParams.get("customerId");
  if (cid) {
    const id = toObjectId(cid);
    if (!id) return NextResponse.json({ invoices: [] });
    filter.customerId = id;
  }
  const status = url.searchParams.get("status");
  if (status) filter.status = status;

  const invoices = await (await getDb())
    .collection("invoices")
    .aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      { $limit: 500 },
      {
        $lookup: {
          from: "customers",
          localField: "customerId",
          foreignField: "_id",
          as: "customer",
          pipeline: [{ $project: { prefix: 1, firstName: 1, lastName: 1, email: 1, mobile: 1 } }],
        },
      },
      { $set: { customer: { $first: "$customer" } } },
    ])
    .toArray();
  return NextResponse.json({ invoices });
}

export async function POST(req: Request) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const body = await req.json().catch(() => ({}));
  const customerId = toObjectId(String(body.customerId || ""));
  const db = await getDb();
  if (!customerId || !(await db.collection("customers").findOne({ _id: customerId })))
    return bad("Select a valid customer for this invoice");
  const parsed = parseInvoice(body);
  if (parsed.error) return bad(parsed.error);

  const now = new Date();
  const number = await nextSequence("invoice", FIRST_INVOICE_NUMBER);
  const doc = { ...parsed.data, number, customerId, createdBy: g.session.name, createdAt: now, updatedAt: now };
  const { insertedId } = await db.collection("invoices").insertOne(doc);
  return NextResponse.json({ invoice: { ...doc, _id: insertedId } }, { status: 201 });
}
