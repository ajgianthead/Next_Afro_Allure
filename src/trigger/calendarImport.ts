import { configure, schedules } from "@trigger.dev/sdk";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { refreshBusyCalendar } from "../features/calendar/server/importBusy";

configure({
  secretKey: process.env.TRIGGER_API_KEY,
});

// Every 30 minutes: re-reads each Growth business's personal calendar (its
// secret iCal address) so new events block booking times. A business that's
// no longer on Growth has its imported busy times cleared.
export const calendarImport = schedules.task({
  id: "calendar-import",
  cron: "*/30 * * * *",
  maxDuration: 900,
  run: async () => {
    const db = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_ROLE_SECRET_KEY!
    );
    const { data: rows } = await db.from("business_calendars").select("business_id").not("import_url", "is", null);
    let refreshed = 0, failed = 0, cleared = 0;
    for (const r of rows ?? []) {
      const { data: biz } = await db.from("business_users").select("plan_type").eq("business_id", r.business_id).maybeSingle();
      if (biz?.plan_type !== "GROWTH") {
        await db.from("calendar_busy").delete().eq("business_id", r.business_id);
        cleared++;
        continue;
      }
      const res = await refreshBusyCalendar(db as any, r.business_id);
      if (res.ok) refreshed++; else failed++;
    }
    const result = { refreshed, failed, cleared };
    console.log("Calendar import:", result);
    return result;
  },
});
