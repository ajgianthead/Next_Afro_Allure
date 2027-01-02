// Open times for the companion app's openings picture: the same times, modes
// and caption as Share Openings on the website.

import { DateTime } from 'luxon'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { buildOpenings, openingsCaption, type TimesMode } from '@/features/openings/openings'
import { computeServiceStarts } from '@/features/openings/server/compute'
import { loadEmailBrand } from '@/lib/email/brand'
import { bookingUrlLabel } from '@/lib/bookingUrl'
import { resolveTimezone } from '@/lib/timezone'
import { isUuid } from './appointments'
import type { MobileContext } from './route'

export async function getOpeningsFor({ req, business }: MobileContext) {
    const q = new URL(req.url).searchParams
    const ids = (q.get('services') ?? '').split(',').filter(isUuid)
    const mode: TimesMode = q.get('times') === 'every' ? 'every' : q.get('times') === 'few' ? 'few' : 'windows'
    const today = DateTime.now().setZone(resolveTimezone((business.account_settings as any)?.timezone)).startOf('day')
    const range = q.get('range')
    const last = range === 'week' ? today.endOf('week') : range === 'month' ? today.endOf('month') : today.plus({ days: 6 })
    const span = Math.max(1, Math.ceil(last.diff(today, 'days').days))

    const admin = createAdminClient()
    const [found, brand] = await Promise.all([
        computeServiceStarts(admin, business.business_id, ids.length ? ids : null, span),
        loadEmailBrand(admin as any, business.business_id),
    ])
    const end = last.toISODate()!
    const services = found.services.map(s => ({ ...s, days: s.days.filter(d => d.date <= end) }))
    const built = buildOpenings(services, mode, !ids.length)
    const link = bookingUrlLabel(business.url_name, '/book', business.email)
    return {
        days: built.days,
        services: `${built.legend}${built.varies ? ', times vary by service' : ''}`,
        link,
        caption: openingsCaption(business.business_name, built.days.map(d => ({ label: DateTime.fromISO(d.date).toFormat('ccc L/d'), times: d.times })), link),
        look: {
            background: brand?.background ?? '#FAF7F2',
            text: brand?.text ?? '#1A1818',
            accent: brand?.primary ?? business.brand_color ?? '#C9974A',
            logoUrl: brand?.logoUrl ?? null,
        },
    }
}
