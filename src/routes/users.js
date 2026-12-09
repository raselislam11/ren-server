import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { verifyToken, verifyAdmin } from "../middlewares/auth.js";
import { wrap } from "../utils/helpers.js";

const router = Router();
// BetterAuth _id ObjectId o hote pare, string o hote pare - duto-ei handle kora hoyeche
const idFilter = (id) => (ObjectId.isValid(id) ? { $or: [{ _id: new ObjectId(id) }, { _id: id }] } : { _id: id });
const safe = { projection: { password: 0 } };

router.get("/me", verifyToken, wrap(async (req, res) => {
  const db = await getDb();
  const user = await db.collection("user").findOne({ email: req.user.email }, safe);
  res.json(user);
}));

router.patch("/me", verifyToken, wrap(async (req, res) => {
  const { name, image, phone, address } = req.body;
  const update = {};
  if (name) update.name = name;
  if (image !== undefined) update.image = image;
  if (phone !== undefined) update.phone = phone;
  if (address !== undefined) update.address = address;
  const db = await getDb();
  await db.collection("user").updateOne({ email: req.user.email }, { $set: { ...update, updatedAt: new Date() } });
  res.json({ message: "Profile updated" });
}));

router.get("/", verifyToken, verifyAdmin, wrap(async (req, res) => {
  const db = await getDb();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Number(req.query.limit) || 10);
  const col = db.collection("user");
  const [data, total] = await Promise.all([
    col.find({}, safe).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    col.countDocuments(),
  ]);
  res.json({ data, total, page, totalPages: Math.ceil(total / limit) });
}));

router.patch("/:id/role", verifyToken, verifyAdmin, wrap(async (req, res) => {
  const { role } = req.body;
  if (!["customer", "owner", "admin"].includes(role)) return res.status(400).json({ message: "Invalid role" });
  const db = await getDb();
  const result = await db.collection("user").updateOne(idFilter(req.params.id), { $set: { role } });
  if (!result.matchedCount) return res.status(404).json({ message: "User not found" });
  res.json({ message: "Role updated" });
}));

export default router;
