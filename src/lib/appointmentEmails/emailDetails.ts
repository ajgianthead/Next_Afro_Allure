import { createAdminClient } from '@/app/utils/supabase/admin'
import { clientPrepFor, serviceLabel } from '@/features/services/pricing'
import { parseRefundPolicy, policyLines } from '@/features/refunds/policy'
import { parseConsentRecord } from '@/features/agreements/agreements'
import { DateTime } from 'luxon'

/**
 * Style options and prep for an appointment's emails: the service name is
 * extended with the chosen options ("Knotless braids — Small · Waist"), and
 * client emails get the prep checklist. Server-only; never throws (emails
 * still send with the plain service name if the lookup fails).
 */
export async function getAppointmentEmailDetails(appointmentId: string, fallbackServiceName: string) {
    try {
        const { data } = await createAdminClient()
            .from('appointments')
            .select('selected_options, service_data, policy_id, agreements, paid_deposit, deposit_price')
            .eq('id', appointmentId)
            .maybeSingle()
        const { data: policyRow } = data?.policy_id
            ? await createAdminClient().from('business_policies').select('refund_policy').eq('id', data.policy_id).maybeSingle()
            : { data: null }
        const refundPolicy = parseRefundPolicy(policyRow?.refund_policy)
        const consent = parseConsentRecord(data?.agreements)
        return {
            serviceName: serviceLabel(fallbackServiceName, data?.selected_options),
            prep: clientPrepFor(data?.service_data, data?.selected_options),
            policy: refundPolicy
                ? [...policyLines(refundPolicy, data?.paid_deposit ? Number(data?.deposit_price ?? 0) || true : null), ...(refundPolicy.notes.trim() ? [refundPolicy.notes.trim()] : [])]
                : null,
            agreements: consent?.items ?? null,
            agreementsAt: consent ? DateTime.fromISO(consent.accepted_at).toUTC().toFormat("LLL d, yyyy 'at' h:mm a 'UTC'") : null,
        }
    } catch {
        return { serviceName: fallbackServiceName, prep: null, policy: null, agreements: null, agreementsAt: null }
    }
}
