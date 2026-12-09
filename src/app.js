import "dotenv/config";
import express from "express";
import cors from "cors";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";
import users from "./routes/users.js";
import equipment from "./routes/equipment.js";
import favorites from "./routes/favorites.js";
import payments from "./routes/payments.js";
import bookings from "./routes/bookings.js";
import analytics from "./routes/analytics.js";
import reviews from "./routes/reviews.js";
import { completeExpiredBookings } from "./services/cron.js";

const app = express();
const origins = (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((s) => s.trim());

app.use(cors({
  origin: (origin, cb) => (!origin || origins.includes(origin) ? cb(null, true) : cb(new Error("Not allowed by CORS"))),
  credentials: true,
}));
app.use(express.json());

app.get("/", (req, res) => res.json({ name: "RentX API", status: "ok" }));
app.use("/users", users);
app.use("/equipment", equipment);
app.use("/favorites", favorites);
app.use("/payments", payments);
app.use("/bookings", bookings);
app.use("/analytics", analytics);
app.use("/reviews", reviews);

// Vercel e node-cron reliable na, tai external cron theke eta hit korte hobe
app.get("/cron/run", async (req, res, next) => {
  try {
    if (!process.env.CRON_SECRET || req.headers["x-cron-secret"] !== process.env.CRON_SECRET)
      return res.status(401).json({ message: "Unauthorized" });
    res.json({ completed: await completeExpiredBookings() });
  } catch (e) { next(e); }
});

app.use(notFound);
app.use(errorHandler);

export default app;
