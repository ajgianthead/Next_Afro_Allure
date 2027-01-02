// Clients and services for the companion app.

import { addCreateNewClient, getBusinessClients, type Client } from '@/app/dashboard/(other)/clients/actions'
import { parseStyleOptions } from '@/features/services/pricing'
import { appointmentSummary } from '../appointments'
import { isUuid } from './appointments'
import { MobileError, notFound, type MobileContext } from './route'

const toClient = (c: Client) => ({ id: c.client_id ?? '', firstName: c.first_name, lastName: c.last_name, email: c.email, phone: c.phone_number })

export async function listClients({ business }: MobileContext) {
    const rows = await getBusinessClients(business.business_id)
    if (!Array.isArray(rows)) throw new Error(rows.message)
    return rows.map(toClient).sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`))
}

export async function getClient({ supabase, business }: MobileContext, id: string) {
    if (!isUuid(id)) throw notFound('Client')
    const { data: link, error } = await supabase.from('business_clients')
        .select('client_users!inner(client_id, email, first_name, last_name, phone_number)')
        .eq('business', business.business_id).eq('client', id).eq('banned', false).limit(1).maybeSingle()
    if (error) throw new Error(error.message)
    if (!link) throw notFound('Client')
    const client = toClient(link.client_users as unknown as Client)

    // Bookings carry the client's details as they were typed in, so match on those (two plain
    // lookups: nothing typed by a client goes into a filter string).
    const visits = () => supabase.from('appointments').select('*').eq('business', business.business_id).order('start', { ascending: false }).limit(50)
    const found = await Promise.all([
        client.email ? visits().eq('client_metadata->>email', client.email) : null,
        client.phone ? visits().eq('client_metadata->>phoneNumber', client.phone) : null,
    ])
    for (const r of found) if (r?.error) throw new Error(r.error.message)
    const byId = new Map(found.flatMap(r => r?.data ?? []).map(a => [a.id, a]))
    const appointments = [...byId.values()].sort((a, b) => b.start.localeCompare(a.start)).slice(0, 50).map(appointmentSummary)
    return { ...client, appointments }
}

export async function addClient({ business, body }: MobileContext) {
    const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
    const input = { first_name: text(body.firstName), last_name: text(body.lastName), email: text(body.email), phone_number: text(body.phone) }
    if (!input.first_name) throw new MobileError('Enter a first name.')
    if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new MobileError('Enter a valid email.')
    const res = await addCreateNewClient(input, business.business_id)
    // Problems come back as plain words.
    if (typeof res === 'string') throw new MobileError(res)
    return toClient(res as Client)
}

export async function listServices({ supabase, business }: MobileContext) {
    const [services, addons] = await Promise.all([
        supabase.from('services').select('*').eq('business', business.business_id).order('name'),
        supabase.from('service_addons').select('id, name, price').eq('business_id', business.business_id),
    ])
    if (services.error) throw new Error(services.error.message)
    if (addons.error) throw new Error(addons.error.message)
    const byId = new Map(addons.data.map(a => [a.id, { id: a.id, name: a.name, priceCents: a.price }]))
    return services.data.map(s => ({
        id: s.id,
        name: s.name,
        priceCents: s.price,
        minutes: s.length,
        photoUrl: s.photo_url,
        addons: ((s.addons ?? []) as string[]).flatMap(id => byId.get(id) ?? []),
        /** Size, length and hair choices, as in src/features/services/pricing.ts. */
        styleOptions: parseStyleOptions(s.style_options),
    }))
}
