import nodemailer from "nodemailer";

let transporter;
const getTransporter = () => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return (transporter ??= nodemailer.createTransport({ service: "gmail", auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS } }));
};

// email fail korleo server crash korbe na
export async function sendBookingCompleted(booking) {
  try {
    const t = getTransporter();
    if (!t) return;
    const html = (who) => `
      <div style="font-family:Arial,sans-serif;max-width:520px">
        <h2 style="color:#0e4a5a">Rental completed</h2>
        <p>Hi ${who}, the rental of <b>${booking.equipmentName}</b> (${booking.startDate} to ${booking.endDate}) is now complete.</p>
        <p>Total: <b>$${booking.totalAmount}</b></p><p>Thanks for using RentX.</p>
      </div>`;
    await Promise.all([
      t.sendMail({ from: `RentX <${process.env.EMAIL_USER}>`, to: booking.customer.email, subject: "Your rental is complete", html: html(booking.customer.name) }),
      t.sendMail({ from: `RentX <${process.env.EMAIL_USER}>`, to: booking.owner.email, subject: "A rental on your equipment is complete", html: html(booking.owner.name) }),
    ]);
  } catch (err) {
    console.error("Email failed:", err.message);
  }
}
