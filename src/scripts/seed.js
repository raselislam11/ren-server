// usage: npm run seed  (approved sample equipment insert kore)
import "dotenv/config";
import { getDb } from "../config/db.js";

const seedOwnerEmail = process.env.SEED_OWNER_EMAIL || "owner@rentx.com";

const categoryColors = {
  "Construction Equipment": "b45309",
  "Photography Equipment": "6d28d9",
  "Vehicles & Transportation": "0369a1",
  "Agriculture Equipment": "15803d",
  Electronics: "4338ca",
  "Event Equipment": "be185d",
};

const img = (name, category) => {
  const label = name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#${categoryColors[category] || "0f172a"}"/><text x="50%" y="50%" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="34" font-weight="700">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const items = [
  ["Mini Excavator 3.5T", "Construction Equipment", "Dhaka", 120, "daily", 4, "Kubota", "KX040"],
  ["Concrete Mixer 350L", "Construction Equipment", "Gazipur", 35, "daily", 6, "Lutian", "LT350"],
  ["Scaffolding Set 50m", "Construction Equipment", "Chattogram", 90, "weekly", 10, "Altrad", "A50"],
  ["Mirrorless Camera Kit", "Photography Equipment", "Dhaka", 45, "daily", 5, "Sony", "A7 IV"],
  ["Studio Lighting Set", "Photography Equipment", "Sylhet", 60, "daily", 3, "Godox", "SL-60"],
  ["Cinema Drone 4K", "Photography Equipment", "Dhaka", 80, "daily", 2, "DJI", "Mavic 3"],
  ["Pickup Truck 1.5T", "Vehicles & Transportation", "Dhaka", 70, "daily", 5, "Toyota", "Hilux"],
  ["Cargo Van", "Vehicles & Transportation", "Rajshahi", 400, "weekly", 3, "Hyundai", "H350"],
  ["Forklift 3T", "Vehicles & Transportation", "Narayanganj", 900, "monthly", 2, "Toyota", "8FD30"],
  ["Compact Tractor 40HP", "Agriculture Equipment", "Mymensingh", 150, "daily", 3, "Mahindra", "Yuvo"],
  ["Power Tiller", "Agriculture Equipment", "Bogura", 40, "daily", 8, "Kubota", "PT-12"],
  ["Rice Harvester", "Agriculture Equipment", "Rangpur", 1200, "monthly", 2, "Yanmar", "AW70"],
  ["Gaming Laptop 16\"", "Electronics", "Dhaka", 25, "daily", 6, "ASUS", "ROG G16"],
  ["4K Projector", "Electronics", "Khulna", 30, "daily", 4, "Epson", "EB-L260"],
  ["LED Video Wall 3x2m", "Electronics", "Dhaka", 220, "daily", 2, "Absen", "A27"],
  ["Event Tent 10x10m", "Event Equipment", "Cumilla", 85, "daily", 7, "Gala", "T10"],
  ["PA Sound System", "Event Equipment", "Dhaka", 75, "daily", 5, "JBL", "PRX"],
  ["Stage Platform 6x4m", "Event Equipment", "Gazipur", 300, "weekly", 3, "Layher", "SP64"],
  ["Telehandler 4T", "Construction Equipment", "Narayanganj", 260, "daily", 3, "JCB", "540-170"],
  ["Drone Sprayer 10L", "Agriculture Equipment", "Bogura", 95, "daily", 4, "DJI", "Agras T10"],
];

const db = await getDb();
const seedUser = await db.collection("user").findOne({ email: seedOwnerEmail });
if (!seedUser) {
  console.error(`Owner ${seedOwnerEmail} not found. Register that email first (it becomes an owner after role change).`);
  process.exit(1);
}
const owner = { id: String(seedUser._id), name: seedUser.name, email: seedUser.email, image: seedUser.image || "" };
const docs = items.map(([name, category, location, rentalPrice, rentalType, availableQuantity, brand, model], i) => ({
  name, category, location, rentalPrice, rentalType, availableQuantity, brand, model,
  description: `${name} in good working condition, serviced regularly. Suitable for short and long rentals. Pickup or delivery available in ${location}.`,
  condition: "Excellent", terms: "Valid NID required. Renter is responsible for damage. Late returns are charged at the daily rate.",
  image: img(name, category), images: [img(name, category)], status: "approved", owner, seeded: true, createdAt: new Date(Date.now() - i * 3600 * 1000),
}));
await db.collection("equipment").deleteMany({ $or: [{ seeded: true }, { "owner.id": "seed-owner" }] });
await db.collection("equipment").insertMany(docs);
console.log(`Seeded ${docs.length} equipment items for ${seedOwnerEmail}`);
process.exit(0);
