// usage: npm run make-admin -- user@email.com
import "dotenv/config";
import { getDb } from "../config/db.js";

const email = process.argv[2];
if (!email) { console.log("Usage: npm run make-admin -- user@email.com"); process.exit(1); }
const db = await getDb();
const r = await db.collection("user").updateOne({ email }, { $set: { role: "admin" } });
console.log(r.matchedCount ? `${email} is now admin` : "User not found - age register koro");
process.exit(0);
