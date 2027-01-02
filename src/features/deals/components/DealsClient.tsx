'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Lock, Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { parseStyleOptions, gridKey } from '@/features/services/pricing'
import {
    DEAL_DAY_LABELS, dealAmountText, dealConditionsText, dealFromRow, dealProblem, usesGrowthRules,
    type Deal, type DealTarget,
} from '../deals'
import { deleteDealAction, saveDealAction, setDealActiveAction } from '../server/actions'

export interface DealService { id: string; name: string; category_id?: string | null; style_options?: unknown }
export interface DealCategory { id: string; name: string }

const BLANK: Deal = dealFromRow({ name: '', kind: 'percent', value: 10, target: { type: 'all' } })

/** /dashboard/deals: list, create, edit, pause and delete deals. */
export function DealsClient({ deals: initial, services, categories, growth }: { deals: Deal[]; services: DealService[]; categories: DealCategory[]; growth: boolean }) {
    const router = useRouter()
    const [deals, setDeals] = useState(initial)
    const [editing, setEditing] = useState<Deal | null>(null)
    const [pending, start] = useTransition()

    const targetText = (t: DealTarget) => {
        switch (t.type) {
            case 'all': return 'All services'
            case 'services': return t.serviceIds.map(id => services.find(s => s.id === id)?.name ?? 'Removed service').join(', ')
            case 'category': return t.categoryIds.map(id => categories.find(c => c.id === id)?.name ?? 'Removed category').join(', ')
            case 'options': return `${services.find(s => s.id === t.serviceId)?.name ?? 'Removed service'}: ${t.keys.length} option${t.keys.length === 1 ? '' : 's'}`
        }
    }

    const toggle = (d: Deal) => start(async () => {
        const res = await setDealActiveAction(d.id, !d.active)
        if (!res.ok) return void toast.error(res.error)
        setDeals(list => list.map(x => (x.id === d.id ? { ...x, active: !d.active } : x)))
    })
    const remove = (d: Deal) => {
        if (!window.confirm(`Delete “${d.name}”? Bookings that used it keep their price.`)) return
        start(async () => {
            const res = await deleteDealAction(d.id)
            if (!res.ok) return void toast.error(res.error)
            setDeals(list => list.filter(x => x.id !== d.id))
        })
    }

    return (
        <div className="aa-page flex flex-col gap-5" data-testid="deals-page">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold">Deals</h1>
                    <p className="text-sm text-muted-foreground">
                        Money off services, options or a whole category. Clients see a deal badge and the lower price on your booking page, website and shared openings.
                    </p>
                </div>
                <Button onClick={() => setEditing({ ...BLANK })}><Plus className="size-4" /> New deal</Button>
            </div>

            {deals.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
                    <Tag className="size-6 text-muted-foreground" />
                    <p className="font-medium">No deals yet</p>
                    <p className="max-w-md text-sm text-muted-foreground">Fill a slow week, welcome new clients or reward a holiday rush. One deal per booking, and deals never stack with rewards or referral discounts: the bigger saving wins.</p>
                    <Button variant="outline" className="mt-2" onClick={() => setEditing({ ...BLANK })}>Create your first deal</Button>
                </div>
            ) : (
                <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-4">
                    {deals.map(d => {
                        const conditions = dealConditionsText(d)
                        const blocked = !growth && usesGrowthRules(d)
                        return (
                            <li key={d.id} className="flex flex-col gap-2 rounded-xl border p-4" data-testid="deal-card" style={{ opacity: d.active ? 1 : 0.6 }}>
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold">{d.name}</p>
                                        <p className="text-sm text-muted-foreground">{targetText(d.target)}</p>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">{dealAmountText(d)}</span>
                                </div>
                                {(conditions || d.code || d.maxUses != null) && (
                                    <p className="text-xs text-muted-foreground">
                                        {[d.code ? `Code ${d.code}` : '', conditions, d.maxUses != null ? `${d.uses}/${d.maxUses} used` : ''].filter(Boolean).join(' · ')}
                                    </p>
                                )}
                                {blocked && <p className="flex items-center gap-1 text-xs text-amber-700"><Lock size={12} /> Paused: uses Growth extras</p>}
                                <div className="mt-auto flex items-center gap-2 pt-1">
                                    <Button size="sm" variant="outline" onClick={() => toggle(d)} disabled={pending}>{d.active ? 'Pause' : 'Turn on'}</Button>
                                    <Button size="sm" variant="ghost" aria-label={`Edit ${d.name}`} onClick={() => setEditing(d)}><Pencil className="size-4" /> Edit</Button>
                                    <Button size="sm" variant="ghost" aria-label={`Delete ${d.name}`} className="ml-auto text-destructive" onClick={() => remove(d)} disabled={pending}><Trash2 className="size-4" /></Button>
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}

            {editing && (
                <DealEditor
                    initial={editing}
                    services={services}
                    categories={categories}
                    growth={growth}
                    onClose={() => setEditing(null)}
                    onSaved={saved => {
                        setDeals(list => (list.some(x => x.id === saved.id) ? list.map(x => (x.id === saved.id ? saved : x)) : [...list, saved]))
                        setEditing(null)
                        router.refresh()
                    }}
                />
            )}
        </div>
    )
}

function Chip({ on, children, onClick, disabled, label }: { on: boolean; children: React.ReactNode; onClick: () => void; disabled?: boolean; label?: string }) {
    return (
        <button type="button" aria-pressed={on} aria-label={label} disabled={disabled} onClick={onClick}
            className={`rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-40 ${on ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
            {children}
        </button>
    )
}

function Section({ title, hint, growthOnly, growth, children }: { title: string; hint?: string; growthOnly?: boolean; growth?: boolean; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <div>
                <p className="flex items-center gap-1.5 text-sm font-medium">
                    {title}
                    {growthOnly && !growth && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><Lock size={10} /> Growth</span>}
                </p>
                {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            </div>
            {children}
        </div>
    )
}

function DealEditor({ initial, services, categories, growth, onClose, onSaved }: {
    initial: Deal; services: DealService[]; categories: DealCategory[]; growth: boolean
    onClose: () => void; onSaved: (d: Deal) => void
}) {
    const [d, setD] = useState<Deal>(initial)
    const [pending, start] = useTransition()
    const [valueText, setValueText] = useState(initial.kind === 'amount' ? String(initial.value / 100) : String(initial.value))
    const set = (patch: Partial<Deal>) => setD(prev => ({ ...prev, ...patch }))
    const problem = dealProblem(d, growth)

    const optionService = d.target.type === 'options' ? services.find(s => s.id === (d.target as any).serviceId) : null
    const optionCells = useMemo(() => {
        const opts = optionService ? parseStyleOptions(optionService.style_options) : null
        if (!opts) return []
        const sizes = opts.sizes.length ? opts.sizes : [null]
        const lengths = opts.lengths.length ? opts.lengths : [null]
        return sizes.flatMap(s => lengths.map(l => ({ key: gridKey(s?.id, l?.id), label: [s?.label, l?.label].filter(Boolean).join(' · ') || 'Standard' })))
            .filter(c => opts.grid[c.key]?.available)
    }, [optionService])
    const withOptions = services.filter(s => parseStyleOptions(s.style_options))

    const setValue = (text: string, kind = d.kind) => {
        setValueText(text)
        const n = Number(text)
        set({ kind, value: Number.isFinite(n) ? (kind === 'amount' ? Math.round(n * 100) : Math.round(n)) : 0 })
    }
    const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])

    const save = () => start(async () => {
        const res = await saveDealAction(d as any)
        if (!res.ok) return void toast.error(res.error)
        toast.success(initial.id ? 'Deal saved' : 'Deal created')
        onSaved(res.deal)
    })

    return (
        <Sheet open onOpenChange={open => !open && onClose()}>
            <SheetContent className="flex !w-full flex-col gap-0 overflow-hidden p-0 sm:!max-w-lg" data-testid="deal-editor">
                <SheetHeader className="border-b p-5">
                    <SheetTitle>{initial.id ? 'Edit deal' : 'New deal'}</SheetTitle>
                    <SheetDescription>Comes off the service price (with its options), not add-ons, supplies or fees.</SheetDescription>
                </SheetHeader>
                <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
                    <Section title="Name" hint="Clients see this next to the price.">
                        <Input aria-label="Deal name" placeholder="e.g. New year, new braids" value={d.name} maxLength={80} onChange={e => set({ name: e.target.value })} />
                    </Section>

                    <Section title="Discount">
                        <div className="flex items-center gap-2">
                            <Chip on={d.kind === 'percent'} onClick={() => setValue(valueText, 'percent')}>% off</Chip>
                            <Chip on={d.kind === 'amount'} onClick={() => setValue(valueText, 'amount')}>$ off</Chip>
                            <div className="relative w-28">
                                {d.kind === 'amount' && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>}
                                <Input aria-label="Discount amount" inputMode="decimal" className={d.kind === 'amount' ? 'pl-6' : ''} value={valueText} onChange={e => setValue(e.target.value)} />
                                {d.kind === 'percent' && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>}
                            </div>
                        </div>
                    </Section>

                    <Section title="Applies to">
                        <div className="flex flex-wrap gap-2">
                            <Chip on={d.target.type === 'all'} onClick={() => set({ target: { type: 'all' } })}>All services</Chip>
                            <Chip on={d.target.type === 'services'} onClick={() => set({ target: { type: 'services', serviceIds: [] } })}>Certain services</Chip>
                            <Chip on={d.target.type === 'category'} disabled={!categories.length} onClick={() => set({ target: { type: 'category', categoryIds: [] } })}>A category</Chip>
                            <Chip on={d.target.type === 'options'} disabled={!withOptions.length} onClick={() => set({ target: { type: 'options', serviceId: withOptions[0]?.id ?? '', keys: [] } })}>Certain options</Chip>
                        </div>
                        {d.target.type === 'services' && (
                            <div className="flex flex-wrap gap-2" data-testid="deal-services">
                                {services.map(s => (
                                    <Chip key={s.id} on={(d.target as any).serviceIds.includes(s.id)} onClick={() => set({ target: { type: 'services', serviceIds: toggleIn((d.target as any).serviceIds, s.id) } })}>{s.name}</Chip>
                                ))}
                            </div>
                        )}
                        {d.target.type === 'category' && (
                            <div className="flex flex-wrap gap-2">
                                {categories.map(c => (
                                    <Chip key={c.id} on={(d.target as any).categoryIds.includes(c.id)} onClick={() => set({ target: { type: 'category', categoryIds: toggleIn((d.target as any).categoryIds, c.id) } })}>{c.name}</Chip>
                                ))}
                            </div>
                        )}
                        {d.target.type === 'options' && (
                            <div className="flex flex-col gap-2">
                                <select aria-label="Service with options" value={d.target.serviceId}
                                    onChange={e => set({ target: { type: 'options', serviceId: e.target.value, keys: [] } })}>
                                    {withOptions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                                <div className="flex flex-wrap gap-2">
                                    {optionCells.map(c => (
                                        <Chip key={c.key} on={(d.target as any).keys.includes(c.key)} onClick={() => set({ target: { ...(d.target as any), keys: toggleIn((d.target as any).keys, c.key) } })}>{c.label}</Chip>
                                    ))}
                                </div>
                            </div>
                        )}
                    </Section>

                    <Section title="Dates" hint="Appointments on these days. Leave empty to run until you pause it.">
                        <div className="flex items-center gap-2">
                            <Input type="date" aria-label="Starts on" className="min-w-0 flex-1 sm:w-40 sm:flex-none" value={d.startsOn ?? ''} onChange={e => set({ startsOn: e.target.value || null })} />
                            <span className="text-sm text-muted-foreground">to</span>
                            <Input type="date" aria-label="Ends on" className="min-w-0 flex-1 sm:w-40 sm:flex-none" value={d.endsOn ?? ''} onChange={e => set({ endsOn: e.target.value || null })} />
                        </div>
                    </Section>

                    <div className="flex flex-col gap-5 rounded-xl border p-4">
                        <div>
                            <p className="flex items-center gap-1.5 text-sm font-semibold">Extras {!growth && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><Lock size={10} /> Growth</span>}</p>
                            {!growth && <p className="text-xs text-muted-foreground">Codes, new-client deals, day and time windows and usage limits come with Growth.</p>}
                        </div>
                        <Section title="Code" hint="Only clients who type it get the deal. Leave empty for everyone.">
                            <Input aria-label="Deal code" placeholder="e.g. NEWYEAR" disabled={!growth} value={d.code ?? ''} maxLength={24}
                                onChange={e => set({ code: e.target.value.toUpperCase().replace(/\s+/g, '') || null })} />
                        </Section>
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" disabled={!growth} checked={d.newClientsOnly} onChange={e => set({ newClientsOnly: e.target.checked })} />
                            New clients only (first booking with you)
                        </label>
                        <Section title="Days">
                            <div className="flex flex-wrap gap-1.5">
                                {DEAL_DAY_LABELS.map((label, i) => (
                                    <Chip key={label} disabled={!growth} on={d.days.includes(i + 1)} onClick={() => set({ days: d.days.includes(i + 1) ? d.days.filter(x => x !== i + 1) : [...d.days, i + 1].sort() })}>{label}</Chip>
                                ))}
                            </div>
                        </Section>
                        <Section title="Start times" hint="Appointments starting in this window.">
                            <div className="flex items-center gap-2">
                                <Input type="time" aria-label="From time" className="min-w-0 flex-1 sm:w-32 sm:flex-none" disabled={!growth} value={d.fromTime ?? ''} onChange={e => set({ fromTime: e.target.value || null })} />
                                <span className="text-sm text-muted-foreground">to</span>
                                <Input type="time" aria-label="To time" className="min-w-0 flex-1 sm:w-32 sm:flex-none" disabled={!growth} value={d.toTime ?? ''} onChange={e => set({ toTime: e.target.value || null })} />
                            </div>
                        </Section>
                        <Section title="Usage limit" hint={d.uses ? `Used ${d.uses} time${d.uses === 1 ? '' : 's'} so far.` : 'Stops after this many bookings.'}>
                            <Input aria-label="Usage limit" inputMode="numeric" className="w-32" placeholder="No limit" disabled={!growth} value={d.maxUses ?? ''}
                                onChange={e => set({ maxUses: Number(e.target.value) > 0 ? Math.round(Number(e.target.value)) : null })} />
                        </Section>
                    </div>
                </div>
                <SheetFooter className="flex-row items-center justify-between gap-3 border-t p-4">
                    <p className="min-w-0 text-xs text-destructive">{d.name ? problem : ''}</p>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={onClose}>Cancel</Button>
                        <Button onClick={save} disabled={pending || !!problem}>{initial.id ? 'Save deal' : 'Create deal'}</Button>
                    </div>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    )
}
