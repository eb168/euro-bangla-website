import "server-only";
import { MongoClient, Db, ObjectId } from "mongodb";

const uri = process.env.DB_URL;

declare global {
  // eslint-disable-next-line no-var
  var _ebMongo: Promise<MongoClient> | undefined;
}

function getClient(): Promise<MongoClient> {
  if (!uri) throw new Error("DB_URL is not set in .env");
  if (!global._ebMongo) {
    // Reused across requests while the serverless instance is warm.
    global._ebMongo = new MongoClient(uri, { maxPoolSize: 10, maxIdleTimeMS: 60_000 }).connect().catch((err) => {
      global._ebMongo = undefined;
      throw err;
    });
  }
  return global._ebMongo;
}

let indexesReady = false;

export async function getDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(process.env.DB_NAME || "eurobangla");
  if (!indexesReady) {
    indexesReady = true;
    // Fire-and-forget: createIndex is a no-op when the index exists, so never make a request wait on it.
    void Promise.all([
      db.collection("admins").createIndex({ email: 1 }, { unique: true }),
      db.collection("customers").createIndex({ createdAt: -1 }),
      db.collection("invoices").createIndex({ customerId: 1, createdAt: -1 }),
      db.collection("invoices").createIndex({ number: 1 }, { unique: true }),
      db.collection("sessions").createIndex({ adminId: 1 }),
      db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("login_attempts").createIndex({ key: 1, at: -1 }),
      db.collection("login_attempts").createIndex({ at: 1 }, { expireAfterSeconds: 15 * 60 }),
    ]).catch(() => {
      indexesReady = false;
    });
  }
  return db;
}

export function toObjectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id ? new ObjectId(id) : null;
}

export async function nextSequence(name: string, start: number): Promise<number> {
  const db = await getDb();
  const res = await db
    .collection<{ _id: string; seq: number }>("counters")
    .findOneAndUpdate(
      { _id: name },
      [{ $set: { seq: { $add: [{ $ifNull: ["$seq", start - 1] }, 1] } } }],
      { upsert: true, returnDocument: "after" }
    );
  return res!.seq;
}
