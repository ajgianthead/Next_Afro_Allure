// Working hours and blocked time for the companion app.

import { DateTime } from 'luxon'
import { updateAvailabilityAction } from '@/features/availability/server/actions'
import type { AvailabilityData } from '@/features/availability/utils'
import { resolveTimezone } from '@/lib/timezone'
import { hoursFor, overlap, readSpans, withBlock, withDay, withoutChanges } from '../hours'
import { isUuid } from './appointments'
import { MobileError, notFound, type MobileContext } from './route'

const zoneOf = (business: MobileContext['business']) => resolveTimezone((business.account_settings as any)?.timezone)
const todayIn = (business: MobileContext['business']) => DateTime.now().setZone(zoneOf(business)).toISODate()!

async function schedules({ supabase, business }: MobileContext) {
    const { data, error } = await supabase.from('availabilities').select('id, availability_data').eq('business_id', business.business_id).order('created_at', { ascending: true })
    if (error) throw new Error(error.message)
    return data.map(r => ({ ...(r.availability_data as unknown as AvailabilityData), id: r.id }))
}

const save = ({ business }: MobileContext, d: AvailabilityData) => updateAvailabilityAction(business.business_id, d, d.id, business.default_availability)

/** The schedule used most comes first. */
export async function getHours(ctx: MobileContext) {
    const first = ctx.business.default_availability, today = todayIn(ctx.business)
    const all = await schedules(ctx)
    return all.sort((a, b) => Number(b.id === first) - Number(a.id === first)).map(d => hoursFor(d, today))
}

/** One weekday, every week. */
export async function setWeekday(ctx: MobileContext, id: string) {
    const { body } = ctx
    const own = isUuid(id) ? (await schedules(ctx)).find(d => d.id === id) : undefined
    if (!own) throw notFound('Schedule')
    const day = body.day
    if (!Number.isInteger(day) || day < 0 || day > 6) throw new MobileError('Choose a day.')
    const hours = readSpans(body.hours, 6), breaks = readSpans(body.breaks, 10)
    if (!hours || (body.working === true && !hours.length)) throw new MobileError('Hours need to end after they start.')
    if (overlap(hours)) throw new MobileError('Two sets of hours overlap.')
    if (!breaks) throw new MobileError('Each break needs to end after it starts. You can have up to 10.')
    await save(ctx, withDay(own, day, { working: body.working === true, hours, breaks }))
    return getHours(ctx)
}

const readDate = (ctx: MobileContext) => {
    const date = ctx.body.date
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !DateTime.fromISO(date).isValid) throw new MobileError('Choose a date.')
    if (date < todayIn(ctx.business)) throw new MobileError('That date has passed.')
    return date
}

/** Blocks a date, or part of it, on every schedule: the person is away, whatever the service. */
export async function blockTime(ctx: MobileContext) {
    const date = readDate(ctx)
    const span = ctx.body.allDay === true ? null : readSpans([ctx.body.span], 1)?.[0]
    if (span === undefined) throw new MobileError('The end has to be after the start.')
    const next = (await schedules(ctx)).map(d => withBlock(d, date, span))
    if (next.some(d => !d)) throw new MobileError('That day already has 10 breaks. Block the whole day instead.')
    for (const d of next) await save(ctx, d!)
    return getHours(ctx)
}

/** Back to the usual hours on a date. */
export async function clearDate(ctx: MobileContext) {
    const date = readDate(ctx)
    for (const d of await schedules(ctx)) await save(ctx, withoutChanges(d, date))
    return getHours(ctx)
}
