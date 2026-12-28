import { configure, schedules } from "@trigger.dev/sdk";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { purgeDue, reminderDue } from "../features/claimExpiry/expiry";
import { deleteUnclaimedAccount, hideAccount, setPasswordLink } from "../features/claimExpiry/server/lifecycle";
import { bookingUrl } from "../lib/bookingUrl";
import { SITE_URL } from "../lib/siteUrl";
import ClaimReminderEmail from "../../emails/claim-reminder";

configure({
  secretKey: process.env.TRIGGER_API_KEY,
});

const FROM = "AfroAllure <noreply@reminder.afroallure.co>";

const absolute = (url: string) => (url.startsWith("/") ? `${SITE_URL}${url}` : url);
const longDate = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone });

// Hourly: accounts the admin set up that the owner hasn't claimed. Reminds the
// owner 3 days and 1 day before the expiry, hides the account when it passes,
// and deletes it 30 days after that. Claimed accounts are never touched.
export const claimExpiry = schedules.task({
  id: "claim-expiry",
  cron: "17 * * * *",
  run: async () => {
    const db = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_ROLE_SECRET_KEY!);
    const resend = new Resend(process.env.RESEND_API_KEY);
    const now = new Date();
    const soon = new Date(now.getTime() + 3 * 86_400_000).toISOString();
    let reminded = 0, hidden = 0, deleted = 0;

    // Reminders and expiry: unclaimed, not yet hidden, expiring within 3 days.
    const { data: due, error } = await db
      .from("business_users")
      .select("business_id, business_name, email, url_name, published_site, claim_expires_at, claim_reminders_sent, account_settings")
      .is("claimed_at", null)
      .is("claim_expired_at", null)
      .not("claim_expires_at", "is", null)
      .lte("claim_expires_at", soon);
    if (error) throw error;

    for (const b of due ?? []) {
      if (new Date(b.claim_expires_at).getTime() <= now.getTime()) {
        const r = await hideAccount(db, b.business_id);
        if (r.ok) hidden++;
        else console.error("claim expiry: could not hide", b.business_id, r.error);
        continue;
      }
      const which = reminderDue(b.claim_expires_at, b.claim_reminders_sent ?? 0, now);
      if (!which) continue;
      const link = await setPasswordLink(db, b.email, SITE_URL);
      if (!link.ok) { console.error("claim expiry: no password link for", b.business_id, link.error); continue; }
      const timeZone = (b.account_settings as { timezone?: string } | null)?.timezone || "America/New_York";
      const { error: sendError } = await resend.emails.send({
        from: FROM,
        to: b.email,
        subject: which === 2 ? `Last day to keep the ${b.business_name} website` : `Your ${b.business_name} website comes down in 3 days`,
        react: ClaimReminderEmail({
          businessName: b.business_name,
          expiresOn: longDate(b.claim_expires_at, timeZone),
          daysLeft: which === 2 ? 1 : 3,
          claimUrl: link.url,
          siteUrl: b.published_site ? absolute(bookingUrl(b.url_name)) : null,
        }),
      });
      if (sendError) { console.error("claim expiry: reminder failed for", b.business_id, sendError.message); continue; }
      await db.from("business_users").update({ claim_reminders_sent: which }).eq("business_id", b.business_id);
      reminded++;
    }

    // Deletion: hidden for 30 days and still unclaimed.
    const { data: hiddenRows, error: hiddenError } = await db
      .from("business_users")
      .select("business_id, claim_expired_at")
      .is("claimed_at", null)
      .not("claim_expired_at", "is", null);
    if (hiddenError) throw hiddenError;
    for (const b of hiddenRows ?? []) {
      if (!purgeDue(b.claim_expired_at, now)) continue;
      const r = await deleteUnclaimedAccount(db, b.business_id);
      if (r.ok) deleted++;
      else console.error("claim expiry: could not delete", b.business_id, r.error);
    }

    console.log(`Claim expiry: ${reminded} reminded, ${hidden} hidden, ${deleted} deleted`);
    return { reminded, hidden, deleted };
  },
});
