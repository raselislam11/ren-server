import { createRemoteJWKSet, jwtVerify } from "jose";
import { getDb } from "../config/db.js";

let jwks;
const getJwks = () => (jwks ??= createRemoteJWKSet(new URL(process.env.JWKS_URL)));

// optional hardening: pin the issuer/audience Better Auth signs with (its base URL)
function jwtVerifyOptions() {
  const options = {};
  if (process.env.JWT_ISSUER) options.issuer = process.env.JWT_ISSUER;
  if (process.env.JWT_AUDIENCE) options.audience = process.env.JWT_AUDIENCE;
  if (process.env.JWT_ALGORITHMS)
    options.algorithms = process.env.JWT_ALGORITHMS.split(",").map((a) => a.trim()).filter(Boolean);
  return options;
}

// JWT verify kore, DB theke role niye req.user e boshay
export async function verifyToken(req, res, next) {
  if (!process.env.JWKS_URL) return res.status(500).json({ message: "Server auth is not configured: JWKS_URL is missing" });
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return res.status(401).json({ message: "Unauthorized: token missing" });

  let payload;
  try {
    ({ payload } = await jwtVerify(header.slice(7), getJwks(), jwtVerifyOptions()));
  } catch {
    return res.status(401).json({ message: "Unauthorized: invalid token" });
  }

  try {
    const db = await getDb();
    const user = await db.collection("user").findOne({ email: payload.email });
    if (!user) return res.status(401).json({ message: "Unauthorized: user not found" });
    req.user = {
      id: String(user._id),
      email: user.email,
      name: user.name,
      image: user.image || "",
      role: user.role || "customer",
    };
    return next();
  } catch {
    return res.status(503).json({ message: "Service temporarily unavailable" });
  }
}

const requireRoles = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ message: `Forbidden: ${roles.join(" or ")} only` });

export const verifyRenter = requireRoles("customer");
export const verifyOwner = requireRoles("owner");
export const verifyAdmin = requireRoles("admin");
export const verifyOwnerOrAdmin = requireRoles("owner", "admin");
