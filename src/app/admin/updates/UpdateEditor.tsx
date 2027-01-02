'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bold, ImagePlus, Italic, Link2, List, Loader2, Plus } from 'lucide-react'
import { deleteUpdateAction, publishUpdateAction, saveUpdateAction, unpublishUpdateAction } from '@/features/updates/server/adminActions'
import { releaseMonth, UPDATE_LIMITS, updateProblem, type Release } from '@/features/updates/releases'
import { UPDATE_ICONS, type UpdateIcon } from '@/features/updates/markup'
import { UPDATE_ICON_COMPONENTS, UpdateBody } from '@/features/updates/components/UpdateBody'
import { UpdateHeader } from '@/features/updates/components/UpdateDialog'
import { mediaKindOf, setAdminUploadTarget, UploadError, uploadSiteMedia } from '@/features/siteBuilder/uploads'
import { ADMIN, buttonStyle, Card, inputStyle } from '../ui'

/** Photos in updates belong to no business, so they get a folder of their own (storage folders are uuids). */
const PHOTO_FOLDER = '00000000-0000-0000-0000-000000000000'

const STARTER = `## :new: [Name of the feature](/dashboard)
What it does for them, in a sentence or two.
`

const GUIDE: [string, string][] = [
    ['## Title', 'Starts a new row'],
    ['## :calendar: Title', 'Picks the row’s icon'],
    ['## [Title](/dashboard/deals)', 'Makes the row open a page'],
    ['## Title {Growth}', 'Adds the Growth badge'],
    ['**bold**  *italic*', 'Bold and italic'],
    ['- item', 'Bulleted list'],
    ['[words](https://…)', 'Link'],
]

const button = 'text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50 flex items-center gap-2'
const tool = 'flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors hover:bg-[#F7F4EF] disabled:opacity-50'

type Busy = 'save' | 'publish' | 'unpublish' | 'delete' | null
type Confirming = 'publish' | 'unpublish' | 'delete' | null

/** Writes one update: the text on one side, the window businesses will see on the other. */
export function UpdateEditor({ release }: { release: Release | null }) {
    const router = useRouter()
    const area = useRef<HTMLTextAreaElement>(null)
    const photo = useRef<HTMLInputElement>(null)
    const [id, setId] = useState(release?.id ?? null)
    const [publishedAt, setPublishedAt] = useState(release?.publishedAt ?? null)
    const [form, setForm] = useState({ title: release?.title ?? '', intro: release?.intro ?? '', body: release?.body ?? STARTER })
    const [saved, setSaved] = useState(form)
    const [busy, setBusy] = useState<Busy>(null)
    const [confirming, setConfirming] = useState<Confirming>(null)
    const [uploading, setUploading] = useState(false)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

    const dirty = form.title !== saved.title || form.intro !== saved.intro || form.body !== saved.body
    const set = (patch: Partial<typeof form>) => { setForm(f => ({ ...f, ...patch })); setMsg(null); setConfirming(null) }

    useEffect(() => {
        if (!dirty) return
        const warn = (e: BeforeUnloadEvent) => e.preventDefault()
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
    }, [dirty])

    /** Replaces the selection and selects `select` inside what was put in, ready to type over. */
    const insert = (make: (selected: string) => string, select?: string) => {
        const el = area.current
        if (!el) return
        const { selectionStart: from, selectionEnd: to, value } = el
        const text = make(value.slice(from, to))
        set({ body: value.slice(0, from) + text + value.slice(to) })
        const at = select ? text.indexOf(select) : -1
        requestAnimationFrame(() => {
            el.focus()
            if (at >= 0) el.setSelectionRange(from + at, from + at + select!.length)
            else el.setSelectionRange(from + text.length, from + text.length)
        })
    }

    const addRow = (icon: UpdateIcon) => {
        const el = area.current
        if (!el) return
        // A new row goes after the one being written, not in the middle of it.
        const next = el.value.slice(el.selectionStart).search(/^## /m)
        const at = next > 0 ? el.selectionStart + next : el.value.length
        const before = el.value.slice(0, at).trimEnd()
        el.setSelectionRange(before.length, at)
        insert(() => `${before ? '\n\n' : ''}## :${icon}: Title\nWhat it does for them.\n${next > 0 ? '\n' : ''}`, 'Title')
    }

    const addPhoto = async (file: File | undefined) => {
        if (!file) return
        if (mediaKindOf(file) !== 'image') { setMsg({ ok: false, text: 'Choose a photo (JPG, PNG, WebP or GIF).' }); return }
        setUploading(true)
        setMsg(null)
        setAdminUploadTarget(PHOTO_FOLDER)
        try {
            const { url } = await uploadSiteMedia(file, PHOTO_FOLDER)
            insert(() => `\n![Describe the photo](${url})\n`, 'Describe the photo')
        } catch (err) {
            setMsg({ ok: false, text: err instanceof UploadError ? err.message : 'Upload failed. Please try again.' })
        } finally {
            setAdminUploadTarget(null)
            setUploading(false)
        }
    }

    /** Runs one action with its button busy, and shows what went wrong. */
    const run = async (kind: Exclude<Busy, null>, work: () => Promise<string | null>) => {
        setBusy(kind)
        setMsg(null)
        const problem = await work().catch(() => 'Something went wrong. Check your connection and try again.')
        setBusy(null)
        setConfirming(null)
        if (problem) setMsg({ ok: false, text: problem })
        return !problem
    }

    const save = async (): Promise<{ id: string } | { problem: string }> => {
        const sending = form
        const res = await saveUpdateAction(id, sending)
        if (!res.ok) return { problem: res.error }
        setSaved(sending)
        if (!id) {
            setId(res.data.id)
            // Keeps what's on screen, and a refresh comes back to this update.
            window.history.replaceState(null, '', `/admin/updates/${res.data.id}`)
        }
        return res.data
    }

    const onSave = async () => {
        if (await run('save', async () => { const r = await save(); return 'problem' in r ? r.problem : null })) {
            setMsg({ ok: true, text: publishedAt ? 'Saved. The changes are live.' : 'Draft saved. Only you can see it.' })
        }
    }

    const onPublish = async () => {
        const done = await run('publish', async () => {
            const problem = updateProblem(form, true)
            if (problem) return problem
            const r = await save()
            if ('problem' in r) return r.problem
            const res = await publishUpdateAction(r.id)
            return res.ok ? null : res.error
        })
        if (done) {
            setPublishedAt(new Date().toISOString())
            setMsg({ ok: true, text: 'Published. Businesses see it the next time they open their dashboard.' })
        }
    }

    const onUnpublish = async () => {
        if (await run('unpublish', async () => { const res = await unpublishUpdateAction(id!); return res.ok ? null : res.error })) {
            setPublishedAt(null)
            setMsg({ ok: true, text: 'Taken down. It’s a draft again.' })
        }
    }

    const onDelete = async () => {
        if (await run('delete', async () => { const res = await deleteUpdateAction(id!); return res.ok ? null : res.error })) router.push('/admin/updates')
    }

    const CONFIRM = {
        publish: { ask: 'Show this to every business?', yes: 'Yes, publish', act: onPublish },
        unpublish: { ask: 'Take this down? If you publish it again later, everyone sees it again.', yes: 'Yes, take it down', act: onUnpublish },
        delete: { ask: 'Delete this draft for good?', yes: 'Yes, delete', act: onDelete },
    } as const

    return (
        <div className="grid items-start gap-6 xl:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-4">
                <Card>
                    <Field label="Title" htmlFor="update-title">
                        <input id="update-title" value={form.title} maxLength={UPDATE_LIMITS.title} onChange={e => set({ title: e.target.value })} placeholder="More control over your bookings" className="rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#A8803F]" style={inputStyle} />
                    </Field>
                    <Field label="Short intro" htmlFor="update-intro">
                        <textarea id="update-intro" rows={2} value={form.intro} maxLength={UPDATE_LIMITS.intro} onChange={e => set({ intro: e.target.value })} placeholder="Here’s what we built for you." className="rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#A8803F]" style={inputStyle} />
                    </Field>
                    <Field label="The update" htmlFor="update-body">
                        <div className="flex flex-wrap items-center gap-1 rounded-t-lg px-1.5 py-1" style={{ border: `1px solid ${ADMIN.border}`, borderBottom: 0 }} role="toolbar" aria-label="Formatting">
                            <RowPicker onPick={addRow} />
                            <button type="button" className={tool} aria-label="Bold" title="Bold" onClick={() => insert(s => `**${s || 'bold text'}**`, 'bold text')}><Bold size={15} /></button>
                            <button type="button" className={tool} aria-label="Italic" title="Italic" onClick={() => insert(s => `*${s || 'italic text'}*`, 'italic text')}><Italic size={15} /></button>
                            <button type="button" className={tool} aria-label="Bulleted list" title="Bulleted list" onClick={() => insert(s => `\n${(s || 'First item').split('\n').map(l => `- ${l}`).join('\n')}\n`, 'First item')}><List size={15} /></button>
                            <button type="button" className={tool} aria-label="Link" title="Link" onClick={() => insert(s => `[${s || 'words'}](/dashboard/page)`, '/dashboard/page')}><Link2 size={15} /></button>
                            <button type="button" className={tool} disabled={uploading} onClick={() => photo.current?.click()}>
                                {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} Photo
                            </button>
                            <input ref={photo} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" aria-label="Add a photo" onChange={e => { addPhoto(e.target.files?.[0]); e.target.value = '' }} />
                        </div>
                        <textarea ref={area} id="update-body" rows={18} value={form.body} maxLength={UPDATE_LIMITS.body} onChange={e => set({ body: e.target.value })} spellCheck className="-mt-1 rounded-b-lg px-3 py-3 font-mono text-[13px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-[#A8803F]" style={inputStyle} />
                    </Field>
                    <details className="text-xs" style={{ color: ADMIN.muted }}>
                        <summary className="cursor-pointer select-none py-1">Formatting guide</summary>
                        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                            {GUIDE.map(([code, what]) => (
                                <div key={code} className="contents"><dt><code style={{ color: ADMIN.cream }}>{code}</code></dt><dd>{what}</dd></div>
                            ))}
                        </dl>
                        <p className="mt-2">Icons: {UPDATE_ICONS.join(', ')}</p>
                    </details>
                </Card>

                {confirming ? (
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={CONFIRM[confirming].ask}>
                        <p className="w-full text-sm">{CONFIRM[confirming].ask}</p>
                        <button type="button" autoFocus disabled={!!busy} onClick={CONFIRM[confirming].act} className={button} style={buttonStyle(true)}>{busy && <Loader2 size={14} className="animate-spin" />}{CONFIRM[confirming].yes}</button>
                        <button type="button" disabled={!!busy} onClick={() => setConfirming(null)} className={button} style={buttonStyle()}>Not now</button>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-center gap-2">
                        {!publishedAt && <button type="button" disabled={!!busy || uploading} onClick={() => { const problem = updateProblem(form, true); if (problem) setMsg({ ok: false, text: problem }); else { setMsg(null); setConfirming('publish') } }} className={button} style={buttonStyle(true)}>Publish</button>}
                        <button type="button" disabled={!!busy || uploading || (!dirty && !!id)} onClick={onSave} className={button} style={buttonStyle(!!publishedAt)}>{busy === 'save' && <Loader2 size={14} className="animate-spin" />}{publishedAt ? 'Save changes' : 'Save draft'}</button>
                        {publishedAt && <button type="button" disabled={!!busy} onClick={() => setConfirming('unpublish')} className={button} style={buttonStyle()}>Take it down</button>}
                        {id && !publishedAt && <button type="button" disabled={!!busy} onClick={() => setConfirming('delete')} className={button} style={buttonStyle()}>Delete</button>}
                        <Link href="/admin/updates" className="px-2 text-sm hover:underline" style={{ color: ADMIN.muted }}>All updates</Link>
                    </div>
                )}
                <p role="status" className="min-h-5 text-sm" style={{ color: msg?.ok ? ADMIN.green : ADMIN.red }}>{msg?.text}</p>
            </div>

            <section aria-label="Preview" className="min-w-0 xl:sticky xl:top-8">
                <h2 className="mb-2 text-xs uppercase tracking-widest" style={{ color: ADMIN.muted }}>What businesses will see</h2>
                <div className="flex max-h-[calc(100dvh-6rem)] max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-xl">
                    <UpdateHeader eyebrow={`What’s new · ${releaseMonth(publishedAt)}`} title={form.title || 'Title'} intro={form.intro || 'Short intro'} />
                    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-5" tabIndex={0} role="region" aria-label="Preview of the update"><UpdateBody markup={form.body} /></div>
                </div>
            </section>
        </div>
    )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-1">
            <label htmlFor={htmlFor} className="text-xs" style={{ color: ADMIN.muted }}>{label}</label>
            {children}
        </div>
    )
}

/** "Add a row": pick its icon and the heading is written for you. */
function RowPicker({ onPick }: { onPick: (icon: UpdateIcon) => void }) {
    const [open, setOpen] = useState(false)
    return (
        <div className="relative" onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
            <button type="button" className={tool} aria-expanded={open} onClick={() => setOpen(o => !o)}><Plus size={15} /> Add a row</button>
            {open && (
                <div className="absolute left-0 top-10 z-10 grid w-60 grid-cols-5 gap-1 rounded-xl p-2 shadow-lg" style={{ backgroundColor: ADMIN.card, border: `1px solid ${ADMIN.border}` }}>
                    {UPDATE_ICONS.map(name => {
                        const Icon = UPDATE_ICON_COMPONENTS[name]
                        return <button key={name} type="button" title={name} aria-label={`Row with the ${name} icon`} onClick={() => { setOpen(false); onPick(name) }} className="flex h-10 items-center justify-center rounded-lg hover:bg-[#FAF0EA]" style={{ color: '#B4372F' }}><Icon size={18} strokeWidth={1.75} /></button>
                    })}
                </div>
            )}
        </div>
    )
}
