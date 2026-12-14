import { configure, task } from "@trigger.dev/sdk";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import Stripe from "stripe";
import { expireUnpaidDeposit } from "../features/manualBooking/server/expireDeposit";

configure({
  secretKey: process.env.TRIGGER_API_KEY,
});

// Runs 24 hours after a business creates an appointment that needs a deposit.
// If the client still hasn't paid, the appointment is cancelled and the slot
// opens back up. Paid, confirmed or already-cancelled appointments are left alone.
export const expireUnpaidDepositTask = task({
  id: "expire-unpaid-deposit",
  maxDuration: 300,
  run: async (payload: { appointmentId: string }) => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_ROLE_SECRET_KEY!
    );
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2025-08-27.basil" });
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await expireUnpaidDeposit({ supabase, stripe, resend }, payload.appointmentId);
    console.log(`Deposit expiry for ${payload.appointmentId}: ${result}`);
    return { result };
  },
});
