import { Router } from "express";
import { getDb } from "../config/db.js";
import { getStripe } from "../config/stripe.js";
import { verifyToken, verifyRenter } from "../middlewares/auth.js";
import { wrap, isValidId, toObjectId, calculateTotal } from "../utils/helpers.js";

const router = Router();
router.use(verifyToken, verifyRenter);

// 1) validate + server-side total + Stripe Checkout Session
router.post("/create-checkout-session", wrap(async (req, res) => {
  const { equipmentId, startDate, endDate, quantity, contactNumber, deliveryAddress, notes } = req.body;
  if (!isValidId(equipmentId)) return res.status(400).json({ message: "Invalid equipment" });
  const qty = Number(quantity);
  const start = new Date(startDate);
  const end = new Date(endDate);
  const today = new Date(new Date().toDateString());
  if (isNaN(start) || isNaN(end) || end < start) return res.status(400).json({ message: "End date must be after start date" });
  if (start < today) return res.status(400).json({ message: "Start date cannot be in the past" });
  if (!qty || qty < 1) return res.status(400).json({ message: "Invalid quantity" });
  if (!contactNumber || !deliveryAddress) return res.status(400).json({ message: "Contact number and delivery address are required" });

  const db = await getDb();
  const eq = await db.collection("equipment").findOne({ _id: toObjectId(equipmentId), status: "approved" });
  if (!eq) return res.status(404).json({ message: "Equipment not available" });
  if (eq.availableQuantity < qty) return res.status(400).json({ message: `Only ${eq.availableQuantity} unit(s) available` });

  const { total, days } = calculateTotal({ price: eq.rentalPrice, rentalType: eq.rentalType, startDate, endDate, quantity: qty });
  const clientUrl = (process.env.CLIENT_URL || "http://localhost:3000").split(",")[0].trim();

  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: req.user.email,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: Math.round(total * 100),
        product_data: { name: `${eq.name} (${qty} x ${days} day rental)` },
      },
    }],
    metadata: {
      userId: req.user.id,
      equipmentId,
      startDate,
      endDate,
      quantity: String(qty),
      contactNumber: String(contactNumber).slice(0, 40),
      deliveryAddress: String(deliveryAddress).slice(0, 300),
      notes: String(notes || "").slice(0, 400),
      total: String(total),
    },
    success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/payment/cancel?equipment=${equipmentId}`,
  });
  res.json({ url: session.url, total });
}));

// 2) payment verify -> booking + payment record (idempotent)
router.post("/confirm", wrap(async (req, res) => {
  const { sessionId } = req.body;
  if (!sessionId) return res.status(400).json({ message: "sessionId required" });
  const db = await getDb();
  const existing = await db.collection("bookings").findOne({ sessionId });
  if (existing) return res.json({ booking: existing, alreadyConfirmed: true });

  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const m = session.metadata || {};
  if (m.userId !== req.user.id) return res.status(403).json({ message: "This payment does not belong to you" });
  if (session.payment_status !== "paid") return res.status(402).json({ message: "Payment not completed" });

  const eq = await db.collection("equipment").findOne({ _id: toObjectId(m.equipmentId) });
  if (!eq) return res.status(404).json({ message: "Equipment no longer exists" });

  const booking = {
    sessionId,
    equipmentId: eq._id,
    equipmentName: eq.name,
    equipmentImage: eq.images?.[0] || eq.image,
    customer: { id: req.user.id, name: req.user.name, email: req.user.email, image: req.user.image },
    owner: eq.owner,
    startDate: m.startDate,
    endDate: m.endDate,
    quantity: Number(m.quantity),
    contactNumber: m.contactNumber,
    deliveryAddress: m.deliveryAddress,
    notes: m.notes,
    totalAmount: Number(m.total),
    paymentStatus: "paid",
    bookingStatus: "confirmed",
    createdAt: new Date(),
  };
  // unique index diye duplicate (double call) block
  await db.collection("bookings").createIndex({ sessionId: 1 }, { unique: true });
  try {
    const { insertedId } = await db.collection("bookings").insertOne(booking);
    booking._id = insertedId;
  } catch (e) {
    if (e.code === 11000) return res.json({ booking: await db.collection("bookings").findOne({ sessionId }), alreadyConfirmed: true });
    throw e;
  }
  await db.collection("payments").insertOne({
    transactionId: session.payment_intent,
    sessionId,
    bookingId: booking._id,
    equipmentId: eq._id,
    equipmentName: eq.name,
    amount: booking.totalAmount,
    currency: session.currency,
    customer: booking.customer,
    owner: booking.owner,
    status: "paid",
    paidAt: new Date(),
  });
  await db.collection("equipment").updateOne({ _id: eq._id }, { $inc: { availableQuantity: -booking.quantity } });
  res.json({ booking, alreadyConfirmed: false });
}));

export default router;
