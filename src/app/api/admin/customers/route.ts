import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { bad, requireAdmin } from "@/lib/server/auth";
import { parseCustomer } from "@/lib/server/parse";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(req: Request) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const status = url.searchParams.get("status") || "";

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (q) {
    const rx = { $regex: escape(q), $options: "i" };
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { mobile: rx }];
  }

  const db = await getDb();
  const customers = await db
    .collection("customers")
    .aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      { $limit: 500 },
      { $lookup: { from: "invoices", localField: "_id", foreignField: "customerId", as: "inv", pipeline: [{ $project: { _id: 1 } }] } },
      { $addFields: { invoiceCount: { $size: "$inv" } } },
      { $project: { inv: 0 } },
    ])
    .toArray();
  return NextResponse.json({ customers });
}

export async function POST(req: Request) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const parsed = parseCustomer(await req.json().catch(() => ({})));
  if (parsed.error) return bad(parsed.error);
  const now = new Date();
  const doc = { ...parsed.data, createdBy: g.session.name, createdAt: now, updatedAt: now };
  const { insertedId } = await (await getDb()).collection("customers").insertOne(doc);
  return NextResponse.json({ customer: { ...doc, _id: insertedId } }, { status: 201 });
}
