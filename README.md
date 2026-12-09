# RentX Server

Express + MongoDB + Stripe API for the RentX Equipment Rental Platform.

**Live URL:** <your-server-vercel-url>

## Key features
- JWT verification (BetterAuth jwt plugin, JWKS) + role middlewares: `verifyToken`, `verifyRenter`, `verifyOwner`, `verifyAdmin`
- Equipment CRUD with admin approval, server-side search / filter / sort / pagination
- Favorites, Stripe Checkout, booking + payment records (server-side total calculation)
- Admin and owner analytics (MongoDB aggregation)
- node-cron job + `/cron/run` endpoint to complete expired bookings, email notifications (nodemailer)

## npm packages
express, cors, dotenv, mongodb, stripe, jose, node-cron, nodemailer

## Run locally
```bash
npm install
cp .env.example .env   # fill values
npm run dev
npm run seed           # sample equipment
npm run make-admin -- you@email.com
```
