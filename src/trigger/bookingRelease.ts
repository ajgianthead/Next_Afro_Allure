import { configure, schedules } from "@trigger.dev/sdk";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { sendDueReleaseEmails } from "../features/automatedBooking/server/releaseEmails";

configure({
  secretKey: process.env.TRIGGER_API_KEY,
});

// Hourly: clients who asked to hear when a business's next dates open (it
// opens a month at a time) get an email once that release has passed. The
// email is in the business's look and comes from AfroAllure's no-reply address.
export const bookingRelease = schedules.task({
  id: "booking-release",
  cron: "7 * * * *",
  run: async () => {
    const db = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_ROLE_SECRET_KEY!);
    const sent = await sendDueReleaseEmails(db, new Resend(process.env.RESEND_API_KEY));
    console.log(`Booking release: ${sent} emailed`);
    return { sent };
  },
});
