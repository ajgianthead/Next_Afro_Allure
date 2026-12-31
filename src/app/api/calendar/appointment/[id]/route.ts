import { createAdminClient } from '@/app/utils/supabase/admin'
import { appointmentIcs } from '@/features/calendar/server/feed'

export const dynamic = 'force-dynamic'

// "Add to calendar" (.ics) link in client emails.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const businessId = new URL(req.url).searchParams.get('b') ?? ''
    const ics = await appointmentIcs(createAdminClient() as any, id.replace(/\.ics$/i, ''), businessId)
    if (!ics) return new Response('Not found', { status: 404 })
    return new Response(ics, {
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Content-Disposition': 'attachment; filename="appointment.ics"',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex',
        },
    })
}
