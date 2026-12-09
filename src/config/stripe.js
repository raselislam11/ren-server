import Stripe from "stripe";
let stripe;
export const getStripe = () => (stripe ??= new Stripe(process.env.STRIPE_SECRET_KEY));
