import { Router } from "express";
import { getDb } from "../config/db.js";
import { verifyToken, verifyOwner, verifyAdmin, verifyOwnerOrAdmin } from "../middlewares/auth.js";
import { wrap, isValidId, toObjectId, buildEquipmentQuery } from "../utils/helpers.js";

const router = Router();
const col = async () => (await getDb()).collection("equipment");

const pickFields = (b) => ({
  name: b.name,
  description: b.description,
  category: b.category,
  location: b.location,
  rentalPrice: Number(b.rentalPrice),
  rentalType: b.rentalType,
  availableQuantity: Number(b.availableQuantity),
  condition: b.condition,
  brand: b.brand,
  model: b.model,
  image: b.image,
  images: Array.isArray(b.images) ? b.images.filter(Boolean).slice(0, 10) : undefined,
  terms: b.terms,
});

// public: approved equipment (server-side search / filter / sort / pagination)
router.get("/", wrap(async (req, res) => {
  const { filter, sort } = buildEquipmentQuery(req.query);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(48, Number(req.query.limit) || 9);
  const c = await col();
  const [data, total] = await Promise.all([
    c.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).toArray(),
    c.countDocuments(filter),
  ]);
  res.json({ data, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
}));

// public: featured 6 (MongoDB limit)
router.get("/featured", wrap(async (req, res) => {
  const c = await col();
  res.json(await c.find({ status: "approved" }).sort({ createdAt: -1 }).limit(6).toArray());
}));

// public: recently added (extra section)
router.get("/recent", wrap(async (req, res) => {
  const c = await col();
  res.json(await c.find({ status: "approved" }).sort({ createdAt: -1 }).skip(6).limit(4).toArray());
}));

router.get("/owner/mine", verifyToken, verifyOwner, wrap(async (req, res) => {
  const c = await col();
  res.json(await c.find({ "owner.id": req.user.id }).sort({ createdAt: -1 }).toArray());
}));

router.get("/admin/all", verifyToken, verifyAdmin, wrap(async (req, res) => {
  const c = await col();
  res.json(await c.find({}).sort({ createdAt: -1 }).toArray());
}));

router.get("/:id", verifyToken, wrap(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: "Invalid id" });
  const c = await col();
  const item = await c.findOne({ _id: toObjectId(req.params.id) });
  if (!item) return res.status(404).json({ message: "Equipment not found" });
  // pending/rejected shudhu owner ar admin dekhte pabe
  if (item.status !== "approved" && req.user.role !== "admin" && item.owner?.id !== req.user.id)
    return res.status(404).json({ message: "Equipment not found" });
  res.json(item);
}));

router.post("/", verifyToken, verifyOwner, wrap(async (req, res) => {
  const doc = {
    ...pickFields(req.body),
    status: "pending",
    owner: { id: req.user.id, name: req.user.name, email: req.user.email, image: req.user.image },
    createdAt: new Date(),
  };
  if (!doc.name || !doc.category || !doc.rentalPrice) return res.status(400).json({ message: "Missing required fields" });
  const c = await col();
  const result = await c.insertOne(doc);
  res.status(201).json({ insertedId: result.insertedId });
}));

router.patch("/:id/status", verifyToken, verifyAdmin, wrap(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: "Invalid id" });
  if (!["approved", "rejected", "pending"].includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
  const c = await col();
  await c.updateOne({ _id: toObjectId(req.params.id) }, { $set: { status: req.body.status } });
  res.json({ message: "Status updated" });
}));

router.patch("/:id", verifyToken, verifyOwnerOrAdmin, wrap(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: "Invalid id" });
  const c = await col();
  const filter = { _id: toObjectId(req.params.id) };
  if (req.user.role === "owner") filter["owner.id"] = req.user.id;
  const update = pickFields(req.body);
  Object.keys(update).forEach((k) => update[k] === undefined && delete update[k]);
  // owner edit korle abar approval lagbe
  if (req.user.role === "owner") update.status = "pending";
  const result = await c.updateOne(filter, { $set: update });
  if (!result.matchedCount) return res.status(404).json({ message: "Not found or not allowed" });
  res.json({ message: "Equipment updated" });
}));

router.delete("/:id", verifyToken, verifyOwnerOrAdmin, wrap(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: "Invalid id" });
  const c = await col();
  const filter = { _id: toObjectId(req.params.id) };
  if (req.user.role === "owner") filter["owner.id"] = req.user.id;
  const result = await c.deleteOne(filter);
  if (!result.deletedCount) return res.status(404).json({ message: "Not found or not allowed" });
  res.json({ message: "Equipment deleted" });
}));

export default router;
