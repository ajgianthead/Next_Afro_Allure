import { createAdminClient } from "@/app/utils/supabase/admin";
import { fetchBusinessSiteTheme } from "@/features/automatedBooking/server/siteTheme";
import { bookingUrl } from "@/lib/bookingUrl";
import CompleteClient from "./completeClient";

export const dynamic = 'force-dynamic';

export const metadata = {
    title: 'Payment',
};

export default async function Page({ params }: { params: Promise<{ appointment_id: string }> }) {
    const { appointment_id } = await params
    const { data: appointment } = await createAdminClient()
        .from('appointments')
        .select('business')
        .eq('id', appointment_id)
        .maybeSingle()
    const site = appointment?.business ? await fetchBusinessSiteTheme({ businessId: appointment.business }) : null

    return (
        <CompleteClient
            businessName={site?.businessName ?? ''}
            themeData={site?.theme ?? null}
            homeHref={site ? bookingUrl(site.urlName) : null}
        />
    );
}
