import cron from "node-cron";
import { getDb } from "../config/db.js";
import { sendBookingCompleted } from "./email.js";

// endDate pass hoye gele confirmed booking ke completed kore, quantity ferot dey
export async function completeExpiredBookings() {
  const db = await getDb();
  const today = new Date().toISOString().slice(0, 10);
  const due = await db.collection("bookings").find({ bookingStatus: "confirmed", endDate: { $lt: today } }).toArray();
  for (const b of due) {
    await db.collection("bookings").updateOne({ _id: b._id }, { $set: { bookingStatus: "completed", completedAt: new Date() } });
    await db.collection("equipment").updateOne({ _id: b.equipmentId }, { $inc: { availableQuantity: b.quantity } });
    await sendBookingCompleted(b);
  }
  return due.length;
}

export function startCron() {
  // protidin raat 12:05 e
  cron.schedule("5 0 * * *", () => completeExpiredBookings().catch(console.error));
}
