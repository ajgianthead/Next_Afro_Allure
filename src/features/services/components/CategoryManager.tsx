'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
    categoriesFromKeywordsAction, createCategoryAction, deleteCategoryAction, renameCategoryAction, reorderCategoriesAction,
    type ServiceCategory,
} from '../server/categoryActions'

/** Services page → Categories: the groups shown on the booking page and website. */
export function CategoryManager({ categories, onChange, counts, hasKeywords, onReload }: {
    categories: ServiceCategory[]
    onChange: (next: ServiceCategory[]) => void
    /** Services in each category id. */
    counts: Record<string, number>
    /** Some service has keywords (offer to turn them into categories). */
    hasKeywords: boolean
    onReload: () => void
}) {
    const [name, setName] = useState('')
    const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
    const [pending, start] = useTransition()

    const add = () => start(async () => {
        const res = await createCategoryAction(name)
        if (!res.ok) return void toast.error(res.error)
        onChange([...categories, res.category])
        setName('')
    })
    const rename = () => editing && start(async () => {
        const res = await renameCategoryAction(editing.id, editing.name)
        if (!res.ok) return void toast.error(res.error)
        onChange(categories.map(c => (c.id === editing.id ? { ...c, name: editing.name.trim() } : c)))
        setEditing(null)
    })
    const remove = (c: ServiceCategory) => {
        if (counts[c.id] && !window.confirm(`Remove “${c.name}”? Its ${counts[c.id]} service${counts[c.id] === 1 ? '' : 's'} will have no category.`)) return
        start(async () => {
            const res = await deleteCategoryAction(c.id)
            if (!res.ok) return void toast.error(res.error)
            onChange(categories.filter(x => x.id !== c.id))
            onReload()
        })
    }
    const move = (i: number, dir: -1 | 1) => {
        const next = [...categories]
        const j = i + dir
        if (j < 0 || j >= next.length) return
        ;[next[i], next[j]] = [next[j], next[i]]
        onChange(next)
        start(async () => { const res = await reorderCategoriesAction(next.map(c => c.id)); if (!res.ok) toast.error(res.error) })
    }
    const fromKeywords = () => start(async () => {
        const res = await categoriesFromKeywordsAction()
        if (!res.ok) return void toast.error(res.error)
        toast.success(res.created ? `Added ${res.created} categor${res.created === 1 ? 'y' : 'ies'} from your keywords` : 'Your keywords already match your categories')
        onReload()
    })

    return (
        <div className="flex flex-col gap-3 rounded-xl border p-4" data-testid="category-manager">
            <div>
                <p className="font-semibold">Categories</p>
                <p className="text-sm text-muted-foreground">Group your services (Braids, Locs, Kids…). Clients see these on your booking page and website, in this order.</p>
            </div>
            {categories.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                    {categories.map((c, i) => (
                        <li key={c.id} className="flex items-center rounded-lg border py-1 pl-3 pr-1 text-sm">
                            {editing?.id === c.id ? (
                                <>
                                    <Input className="mr-2" value={editing.name} maxLength={60} aria-label="Category name" onChange={e => setEditing({ ...editing, name: e.target.value })} onKeyDown={e => e.key === 'Enter' && rename()} />
                                    <Button size="sm" onClick={rename} disabled={pending}>Save</Button>
                                </>
                            ) : (
                                <>
                                    <span className="min-w-0 flex-1 truncate font-medium">{c.name} <span className="block text-xs font-normal text-muted-foreground">{counts[c.id] ?? 0} service{(counts[c.id] ?? 0) === 1 ? '' : 's'}</span></span>
                                    <button type="button" aria-label={`Move ${c.name} up`} disabled={i === 0 || pending} onClick={() => move(i, -1)} className="grid size-9 place-items-center rounded-lg hover:bg-muted disabled:opacity-30"><ArrowUp size={14} /></button>
                                    <button type="button" aria-label={`Move ${c.name} down`} disabled={i === categories.length - 1 || pending} onClick={() => move(i, 1)} className="grid size-9 place-items-center rounded-lg hover:bg-muted disabled:opacity-30"><ArrowDown size={14} /></button>
                                    <button type="button" aria-label={`Rename ${c.name}`} onClick={() => setEditing({ id: c.id, name: c.name })} className="grid size-9 place-items-center rounded-lg hover:bg-muted"><Pencil size={14} /></button>
                                    <button type="button" aria-label={`Remove ${c.name}`} onClick={() => remove(c)} disabled={pending} className="grid size-9 place-items-center rounded-lg text-destructive hover:bg-muted"><Trash2 size={14} /></button>
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <div className="flex gap-2">
                <Input placeholder="New category, e.g. Braids" value={name} maxLength={60} aria-label="New category"
                    onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && name.trim() && add()} />
                <Button onClick={add} disabled={!name.trim() || pending}><Plus className="size-4" /> Add</Button>
            </div>
            {hasKeywords && (
                <button type="button" onClick={fromKeywords} disabled={pending} className="flex items-center gap-1.5 self-start text-xs font-medium text-muted-foreground hover:text-foreground">
                    <Wand2 size={13} /> Turn my keywords into categories
                </button>
            )}
        </div>
    )
}
