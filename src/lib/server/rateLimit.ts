import "server-only";
import { getDb } from "./db";

// Failed-login tracking stored in MongoDB (works on serverless, survives restarts).
// Rows auto-expire through a TTL index on `at` (see db.ts).
export const LOCK_WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;

type Attempt = { key: string; at: Date };

export async function isLocked(email: string, ip: string): Promise<boolean> {
  const col = (await getDb()).collection<Attempt>("login_attempts");
  const since = new Date(Date.now() - LOCK_WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    col.countDocuments({ key: `email:${email}`, at: { $gt: since } }),
    col.countDocuments({ key: `ip:${ip}`, at: { $gt: since } }),
  ]);
  return byEmail >= MAX_PER_EMAIL || byIp >= MAX_PER_IP;
}

export async function recordFailure(email: string, ip: string) {
  const at = new Date();
  await (await getDb()).collection<Attempt>("login_attempts").insertMany([
    { key: `email:${email}`, at },
    { key: `ip:${ip}`, at },
  ]);
}

export async function clearFailures(email: string) {
  await (await getDb()).collection<Attempt>("login_attempts").deleteMany({ key: `email:${email}` });
}
