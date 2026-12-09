import { Router } from "express";
import { getDb } from "../config/db.js";
import { verifyToken, verifyRenter, verifyOwner, verifyAdmin } from "../middlewares/auth.js";
import { wrap } from "../utils/helpers.js";

const router = Router();

async function paged(req, res, filter) {
  const db = await getDb();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Number(req.query.limit) || 10);
  const c = db.collection("bookings");
  const [data, total] = await Promise.all([
    c.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    c.countDocuments(filter),
  ]);
  res.json({ data, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
}

router.get("/mine", verifyToken, verifyRenter, wrap((req, res) => paged(req, res, { "customer.id": req.user.id })));
router.get("/owner", verifyToken, verifyOwner, wrap((req, res) => paged(req, res, { "owner.id": req.user.id })));
router.get("/admin/all", verifyToken, verifyAdmin, wrap((req, res) => paged(req, res, {})));

export default router;
