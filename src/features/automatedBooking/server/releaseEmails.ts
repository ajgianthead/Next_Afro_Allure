// "Tell me when bookings open": emails clients once a business's release
// has passed (src/features/automatedBooking/bookingWindow.ts). Run hourly by
// the Trigger.dev task booking-release. No Next.js imports.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Resend } from "resend";
import { DateTime } from "luxon";
import { businessEmail } from "../../../lib/email/brand";
import { bookingUrl } from "../../../lib/bookingUrl";
import BookingReleaseEmail from "../../../../emails/booking-release";

const FROM = "AfroAllure <noreply@reminder.afroallure.co>";

/** What a release at `at` opened ("March"), from the months its business opens at a time. */
export function openedLabel(at: DateTime, months: number): string {
  const names = Array.from({ length: Math.max(1, months) }, (_, i) => at.plus({ months: i + 1 }).toFormat("LLLL"));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
}

/** Emails everyone whose release has passed and who hasn't been emailed. Returns how many were sent. */
export async function sendDueReleaseEmails(db: SupabaseClient, resend: Resend): Promise<number> {
    const now = new Date().toISOString();
    const { data: due, error } = await db
      .from("booking_release_signups")
      .select("id, business_id, email, first_name, release_at")
      .is("notified_at", null)
      .lte("release_at", now)
      .order("release_at")
      .limit(500);
    if (error) throw error;

    const businesses = new Map<string, { name: string; url: string; months: number; tz: string } | null>();
    let sent = 0;
    for (const s of due ?? []) {
      if (!businesses.has(s.business_id)) {
        const { data: biz } = await db.from("business_users").select("business_name, url_name, booking_policies, account_settings").eq("business_id", s.business_id).maybeSingle();
        const { data: policy } = biz ? await db.from("business_policies").select("booking_window").eq("id", biz.booking_policies).maybeSingle() : { data: null };
        businesses.set(s.business_id, biz ? {
          name: biz.business_name ?? "Your stylist",
          url: bookingUrl(biz.url_name ?? "", "/book"),
          months: Number((policy?.booking_window as any)?.months) || 1,
          tz: (biz.account_settings as any)?.timezone || "America/New_York",
        } : null);
      }
      const biz = businesses.get(s.business_id);
      // Claim it first so a retry never sends twice.
      const { data: claimed } = await db.from("booking_release_signups").update({ notified_at: new Date().toISOString() }).eq("id", s.id).is("notified_at", null).select("id");
      if (!claimed?.length || !biz) continue;
      const label = openedLabel(DateTime.fromISO(s.release_at).setZone(biz.tz), biz.months);
      const body = await businessEmail(db, s.business_id, BookingReleaseEmail({ clientFirstName: s.first_name || "there", businessName: biz.name, label, bookingUrl: biz.url }));
      const { error: sendError } = await resend.emails.send({ from: FROM, to: s.email, subject: `${label} is open for booking with ${biz.name}`, ...body });
      if (sendError) {
        console.error("booking release: email failed for", s.id, sendError.message);
        await db.from("booking_release_signups").update({ notified_at: null }).eq("id", s.id);
        continue;
      }
      sent++;
    }
    return sent;
}
