import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@/lib/server/db";
import { SessionDoc } from "@/lib/server/auth";
import { SESSION_COOKIE, cookieOptions, verifySession } from "@/lib/server/session";

// Deletes the session row, so the token is dead server-side even if someone copied it.
export async function POST() {
  const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (s) await (await getDb()).collection<SessionDoc>("sessions").deleteOne({ _id: s.sid });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  return res;
}
