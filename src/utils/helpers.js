import { ObjectId } from "mongodb";

export const isValidId = (id) => ObjectId.isValid(id) && String(new ObjectId(id)) === String(id);
export const toObjectId = (id) => new ObjectId(id);
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// All Equipment page er server-side search/filter/sort query
export function buildEquipmentQuery(q) {
  const filter = { status: "approved" };
  if (q.search) {
    const re = new RegExp(escapeRegex(q.search), "i");
    filter.$or = [{ name: re }, { location: re }, { category: re }];
  }
  if (q.category) filter.category = q.category;
  if (q.rentalType) filter.rentalType = q.rentalType;
  if (q.minPrice || q.maxPrice) {
    filter.rentalPrice = {};
    if (q.minPrice) filter.rentalPrice.$gte = Number(q.minPrice);
    if (q.maxPrice) filter.rentalPrice.$lte = Number(q.maxPrice);
  }
  if (q.availability === "available") filter.availableQuantity = { $gt: 0 };
  if (q.availability === "unavailable") filter.availableQuantity = { $lte: 0 };
  const sortMap = {
    price_asc: { rentalPrice: 1 },
    price_desc: { rentalPrice: -1 },
    recent: { createdAt: -1 },
  };
  return { filter, sort: sortMap[q.sort] || sortMap.recent };
}

// rental total: price x quantity x duration unit (server e calculate hoy)
export function calculateTotal({ price, rentalType, startDate, endDate, quantity }) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const days = Math.floor((end - start) / 86400000) + 1;
  const units = rentalType === "weekly" ? Math.ceil(days / 7) : rentalType === "monthly" ? Math.ceil(days / 30) : days;
  return { days, units, total: Number((price * quantity * units).toFixed(2)) };
}

// last 12 mash er zero-filled array
export function last12Months() {
  const out = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, month: d.toLocaleString("en", { month: "short" }) });
  }
  return out;
}
