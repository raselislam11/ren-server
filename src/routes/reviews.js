import { Router } from "express";
import { getDb } from "../config/db.js";
import { wrap } from "../utils/helpers.js";

const router = Router();

const defaults = [
  { name: "Tanvir Ahmed", role: "Site manager", rating: 5, comment: "Rented an excavator for two weeks. Delivered on time and the owner checked in twice. Booking took five minutes." },
  { name: "Nusrat Jahan", role: "Wedding photographer", rating: 5, comment: "Got a full lighting kit for a weekend shoot at half the price of buying one. The condition notes were accurate." },
  { name: "Rafiq Hasan", role: "Farm owner", rating: 4, comment: "A tractor for harvest week without owning one all year. Payment was smooth and the receipt was instant." },
  { name: "Maliha Rahman", role: "Event planner", rating: 5, comment: "Stage, sound and tents from one platform. Verified owners made it easy to trust who I was renting from." },
  { name: "Imran Khan", role: "Contractor", rating: 4, comment: "Flexible weekly pricing saved us on a long job. Would like more cities, but the listings are solid." },
];

// reviews empty thakle prothombar default 5ta insert hoy
router.get("/", wrap(async (req, res) => {
  const db = await getDb();
  const c = db.collection("reviews");
  if ((await c.countDocuments()) === 0) await c.insertMany(defaults.map((r) => ({ ...r, createdAt: new Date() })));
  res.json(await c.find({}).sort({ createdAt: -1 }).limit(8).toArray());
}));

export default router;
