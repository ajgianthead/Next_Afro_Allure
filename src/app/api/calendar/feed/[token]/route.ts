import { createAdminClient } from '@/app/utils/supabase/admin'
import { feedForToken } from '@/features/calendar/server/feed'

export const dynamic = 'force-dynamic'

// The private calendar feed a business subscribes to (Booking Settings → Calendar sync).
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params
    const ics = await feedForToken(createAdminClient() as any, token.replace(/\.ics$/i, ''))
    if (!ics) return new Response('Not found', { status: 404 })
    return new Response(ics, {
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Content-Disposition': 'inline; filename="afroallure-bookings.ics"',
            'Cache-Control': 'private, max-age=300',
            'X-Robots-Tag': 'noindex',
        },
    })
}
