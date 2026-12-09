import { Router } from "express";
import { getDb } from "../config/db.js";
import { verifyToken, verifyOwner, verifyAdmin } from "../middlewares/auth.js";
import { wrap, last12Months } from "../utils/helpers.js";

const router = Router();

// aggregation er result ke 12 mash er zero-filled chart array te convert kore
const fill = (rows, field) => {
  const map = Object.fromEntries(rows.map((r) => [r._id, r[field]]));
  return last12Months().map((m) => ({ month: m.month, [field]: map[m.key] || 0 }));
};
const monthGroup = { $dateToString: { format: "%Y-%m", date: "$createdAt" } };
const since = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() - 11, 1);
};

router.get("/admin", verifyToken, verifyAdmin, wrap(async (req, res) => {
  const db = await getDb();
  const [totalUsers, totalEquipment, totalBookings, pendingApprovals, completedRentals, revenue, monthly, byCategory] = await Promise.all([
    db.collection("user").countDocuments(),
    db.collection("equipment").countDocuments(),
    db.collection("bookings").countDocuments(),
    db.collection("equipment").countDocuments({ status: "pending" }),
    db.collection("bookings").countDocuments({ bookingStatus: "completed" }),
    db.collection("payments").aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]).toArray(),
    db.collection("bookings").aggregate([
      { $match: { createdAt: { $gte: since() } } },
      { $group: { _id: monthGroup, bookings: { $sum: 1 } } },
    ]).toArray(),
    db.collection("equipment").aggregate([{ $group: { _id: "$category", value: { $sum: 1 } } }]).toArray(),
  ]);
  res.json({
    totalUsers, totalEquipment, totalBookings, pendingApprovals, completedRentals,
    totalRevenue: revenue[0]?.total || 0,
    monthlyBookings: fill(monthly, "bookings"),
    categoryStats: byCategory.map((c) => ({ name: c._id || "Other", value: c.value })),
  });
}));

router.get("/owner", verifyToken, verifyOwner, wrap(async (req, res) => {
  const db = await getDb();
  const id = req.user.id;
  const [totalListedEquipment, completedRentals, totalBookings, earnings, monthly] = await Promise.all([
    db.collection("equipment").countDocuments({ "owner.id": id }),
    db.collection("bookings").countDocuments({ "owner.id": id, bookingStatus: "completed" }),
    db.collection("bookings").countDocuments({ "owner.id": id }),
    db.collection("payments").aggregate([{ $match: { "owner.id": id } }, { $group: { _id: null, total: { $sum: "$amount" } } }]).toArray(),
    db.collection("payments").aggregate([
      { $match: { "owner.id": id, paidAt: { $gte: since() } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } }, earnings: { $sum: "$amount" } } },
    ]).toArray(),
  ]);
  res.json({
    totalListedEquipment, completedRentals, totalBookings,
    totalEarnings: earnings[0]?.total || 0,
    monthlyEarnings: fill(monthly, "earnings"),
  });
}));

export default router;
