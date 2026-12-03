import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";

export async function GET() {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const { sub, name, email, role } = g.session;
  return NextResponse.json({ user: { id: sub, name, email, role } });
}
