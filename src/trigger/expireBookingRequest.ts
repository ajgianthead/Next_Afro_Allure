import { configure, task } from "@trigger.dev/sdk";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { expireBookingRequest } from "../features/bookingRequests/server/expire";

configure({
  secretKey: process.env.TRIGGER_API_KEY,
});

// Runs when a booking request runs out (24 hours, or the start of the
// appointment if sooner). Requests already accepted, declined or withdrawn
// are left alone.
export const expireBookingRequestTask = task({
  id: "expire-booking-request",
  maxDuration: 300,
  run: async (payload: { appointmentId: string }) => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_ROLE_SECRET_KEY!
    );
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await expireBookingRequest({ supabase, resend }, payload.appointmentId);
    console.log(`Booking request ${payload.appointmentId}: ${result}`);
    return { result };
  },
});
