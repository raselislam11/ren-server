import { Router } from "express";
import { getDb } from "../config/db.js";
import { verifyToken, verifyRenter } from "../middlewares/auth.js";
import { wrap, isValidId, toObjectId } from "../utils/helpers.js";

const router = Router();
router.use(verifyToken, verifyRenter);

router.get("/", wrap(async (req, res) => {
  const db = await getDb();
  const data = await db.collection("favorites").aggregate([
    { $match: { userId: req.user.id } },
    { $lookup: { from: "equipment", localField: "equipmentId", foreignField: "_id", as: "equipment" } },
    { $unwind: "$equipment" },
    { $sort: { createdAt: -1 } },
  ]).toArray();
  res.json(data);
}));

router.get("/ids", wrap(async (req, res) => {
  const db = await getDb();
  const favs = await db.collection("favorites").find({ userId: req.user.id }).toArray();
  res.json(favs.map((f) => String(f.equipmentId)));
}));

router.post("/", wrap(async (req, res) => {
  const { equipmentId } = req.body;
  if (!isValidId(equipmentId)) return res.status(400).json({ message: "Invalid equipment id" });
  const db = await getDb();
  const eqId = toObjectId(equipmentId);
  const exists = await db.collection("favorites").findOne({ userId: req.user.id, equipmentId: eqId });
  if (exists) return res.status(409).json({ message: "Already in favorites" });
  await db.collection("favorites").insertOne({ userId: req.user.id, equipmentId: eqId, createdAt: new Date() });
  res.status(201).json({ message: "Added to favorites" });
}));

router.delete("/:equipmentId", wrap(async (req, res) => {
  if (!isValidId(req.params.equipmentId)) return res.status(400).json({ message: "Invalid id" });
  const db = await getDb();
  await db.collection("favorites").deleteOne({ userId: req.user.id, equipmentId: toObjectId(req.params.equipmentId) });
  res.json({ message: "Removed from favorites" });
}));

export default router;
