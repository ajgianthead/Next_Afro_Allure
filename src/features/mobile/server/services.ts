// Services for the companion app: the list for booking and editing, and changes to the basics.

import { parseStyleOptions } from '@/features/services/pricing'
import { updateServiceAction } from '@/features/services/server/actions'
import { listCategoriesAction } from '@/features/services/server/categoryActions'
import type { ServiceData } from '@/features/services/types'
import { isUuid } from './appointments'
import { MobileError, notFound, type MobileContext } from './route'

export async function listServices({ supabase, business }: MobileContext) {
    const [services, addons, categories] = await Promise.all([
        supabase.from('services').select('*').eq('business', business.business_id).order('name'),
        supabase.from('service_addons').select('id, name, price').eq('business_id', business.business_id),
        listCategoriesAction(),
    ])
    if (services.error) throw new Error(services.error.message)
    if (addons.error) throw new Error(addons.error.message)
    const byId = new Map(addons.data.map(a => [a.id, { id: a.id, name: a.name, priceCents: a.price }]))
    const names = new Map((categories.ok ? categories.categories : []).map(c => [c.id, c.name]))
    return services.data.map(s => ({
        id: s.id,
        name: s.name,
        description: s.description ?? '',
        category: names.get(s.category_id ?? '') ?? null,
        priceCents: s.price,
        minutes: s.length,
        photoUrl: s.photo_url || null,
        addons: ((s.addons ?? []) as string[]).flatMap(id => byId.get(id) ?? []),
        /** Size, length and hair choices, as in src/features/services/pricing.ts. */
        styleOptions: parseStyleOptions(s.style_options),
    }))
}

/** Name, description, price and time. Everything else about the service stays as it is. */
export async function updateService(ctx: MobileContext, id: string) {
    const { supabase, business, body } = ctx
    if (!isUuid(id)) throw notFound('Service')
    const { data: s, error } = await supabase.from('services').select('*').eq('id', id).eq('business', business.business_id).maybeSingle()
    if (error) throw new Error(error.message)
    if (!s) throw notFound('Service')

    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name || name.length > 120) throw new MobileError('Give this service a name.')
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 5000) : s.description
    const minutes = body.minutes
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) throw new MobileError('Choose how long it takes.')
    // With sizes and lengths, each combination has its own price, set on the website.
    const styled = !!parseStyleOptions(s.style_options)
    const price = styled ? s.price : body.priceCents
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) throw new MobileError('Enter a price.')

    // Only these fields are sent for style, prep and the rest: leaving them out keeps them.
    const keep: ServiceData = {
        id: s.id, business: s.business, name, description, price, length: minutes,
        addons: (s.addons ?? []) as unknown as string[], categories: (s.categories ?? []) as string[],
        photo_url: s.photo_url, imagePath: s.imagePath, availability: s.availability,
    }
    await updateServiceAction(business.business_id, keep)
    return (await listServices(ctx)).find(x => x.id === id)
}
