import { MongoClient } from "mongodb";

// serverless e connection cache kora hoy jate bar bar new connection na khule
let cached = globalThis._mongo;
if (!cached) cached = globalThis._mongo = { client: null, promise: null };

export async function getDb() {
  if (!cached.promise) {
    cached.client = new MongoClient(process.env.MONGODB_URI);
    cached.promise = cached.client.connect();
  }
  await cached.promise;
  return cached.client.db(process.env.DB_NAME || "rentx");
}
