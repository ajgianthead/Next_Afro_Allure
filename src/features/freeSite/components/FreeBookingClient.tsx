'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pencil, Sparkles } from 'lucide-react'
import { BuilderEditor, type GuestEditing } from '@/features/builder/editor/BuilderEditor'
import { SAMPLE_INFO } from '@/features/builder/sample'
import { defaultPage } from '@/features/builder/presets'
import type { SiteInfo } from '@/features/siteBuilder/siteData'
import type { BuilderMetadata } from '@/features/builder/render/context'
import { emptyGuestSetup, firstIncompleteStep, guestSiteInfo, readGuestSite, writeGuestSite, type GuestSetup, type GuestStep } from '../guestSite'
import { SetupModal } from './SetupModal'
import { AccountDialog } from './AccountDialog'

const LOGIN_HREF = '/login?next=/dashboard/booking-site'

/**
 * The first page of a free site: the default starter (Soleil, every-plan layouts) without the parts a
 * new business has nothing for yet. Photos can only be added once they have an
 * account and reviews come from bookings, so the Gallery section and the
 * Gallery and Reviews links in the menu and footer are left out (the Reviews section hides itself
 * until there are reviews). Both can be added back in the builder.
 */
function freeSitePage(info: SiteInfo) {
    const page = defaultPage(info, 'STARTER')
    const content = (page.content as any[])
        .filter(section => section.type !== 'Gallery')
        .map(section => {
            const links = section.type === 'Navbar' || section.type === 'Footer' ? section.props?.content?.links : null
            if (!Array.isArray(links)) return section
            const kept = links.filter((l: { href?: string }) => l?.href !== '#gallery' && l?.href !== '#reviews')
            return { ...section, props: { ...section.props, content: { ...section.props.content, links: kept } } }
        })
    return { ...page, content }
}

/**
 * /free-booking for someone without an account: the website builder with the
 * setup modal over it. The setup fills in the business (name, location, hours,
 * services); the builder then opens on a site made from it. Everything stays
 * in this browser until Publish, which creates their account.
 */
export function FreeBookingClient() {
    const [setup, setSetup] = useState<GuestSetup>(emptyGuestSetup)
    // null once the setup is complete and the builder is theirs to edit.
    const [step, setStep] = useState<GuestStep | null>('intro')
    // Editing details from the builder: the builder closes while the modal is open, then reopens with them.
    const [editing, setEditing] = useState(false)
    const [publishing, setPublishing] = useState<unknown>(null)
    const [restored, setRestored] = useState(false)
    // The page as last saved; the builder opens with it.
    const page = useRef<unknown>(null)
    const setupRef = useRef(setup)
    setupRef.current = setup
    const [editorKey, setEditorKey] = useState(0)

    // A site started earlier in this browser picks up where it was left.
    useEffect(() => {
        const saved = readGuestSite()
        if (saved) {
            setSetup(saved.setup)
            page.current = saved.page
            const incomplete = firstIncompleteStep(saved.setup)
            setStep(incomplete === null ? null : saved.setup.businessName.trim() ? incomplete : 'intro')
        }
        setRestored(true)
    }, [])

    const updateSetup = (next: GuestSetup) => {
        setSetup(next)
        writeGuestSite({ setup: next, page: page.current })
    }

    const building = step === null && !editing
    // Their own site is in the builder (or was, until "Services & hours" closed it to save).
    const ownSiteRef = useRef(step === null)
    ownSiteRef.current = step === null

    // The editor keeps the first callbacks it's given, so they only read refs. Saves made by the
    // sample site behind the setup modal are ignored: only their own site is kept.
    const guest = useMemo<GuestEditing>(() => ({
        onSave: data => {
            if (!ownSiteRef.current) return
            page.current = data
            writeGuestSite({ setup: setupRef.current, page: data })
        },
        onPublish: data => {
            page.current = data
            writeGuestSite({ setup: setupRef.current, page: data })
            setPublishing(data)
        },
        // Only over their own site, not the sample behind the setup.
        notice: building ? <GuestNotice onEdit={() => setEditing(true)} /> : undefined,
    }), [building])

    const info = useMemo(() => (building ? guestSiteInfo(setup) : SAMPLE_INFO), [building, setup])
    const metadata = useMemo<BuilderMetadata>(() => ({ info, basePath: '', planType: 'STARTER' }), [info])

    const finishSetup = useCallback(() => {
        setStep(null)
        setEditing(false)
        // A new builder, made from what they just set up.
        setEditorKey(k => k + 1)
    }, [])

    return (
        <>
            {/* The builder shows while they set up (a sample site behind the modal), but not while
                details are edited: closing it saves the latest edits, and it reopens with them. */}
            {!editing && (
                <BuilderEditor
                    key={building ? `own-${editorKey}` : 'sample'}
                    page={building ? (page.current ?? freeSitePage(info)) : null}
                    site={null}
                    metadata={metadata}
                    info={info}
                    businessId="guest"
                    plan="STARTER"
                    siteUrl=""
                    publishedAt={null}
                    guest={guest}
                />
            )}
            {editing && <div className="fixed inset-0" style={{ backgroundColor: '#EFEAE2' }} aria-hidden />}

            {restored && (step !== null || editing) && (
                <SetupModal
                    setup={setup}
                    step={step ?? 'business'}
                    onStep={setStep}
                    onChange={updateSetup}
                    onDone={finishSetup}
                    onCancel={editing ? () => { setStep(null); setEditing(false) } : undefined}
                    loginHref={LOGIN_HREF}
                />
            )}
            {/* Before the browser copy is read, the intro shows as the page (and for search engines). */}
            {!restored && <SetupModal setup={setup} step="intro" onStep={() => { }} onChange={() => { }} onDone={() => { }} loginHref={LOGIN_HREF} />}

            {publishing !== null && (
                <AccountDialog setup={setup} page={publishing} onClose={() => setPublishing(null)} loginHref={LOGIN_HREF} />
            )}
        </>
    )
}

/** The strip above the builder: it's a preview until they make an account. */
function GuestNotice({ onEdit }: { onEdit: () => void }) {
    return (
        <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-[13px]" style={{ background: '#0F0E0E', color: '#FFFFFF' }}>
            <Sparkles size={15} className="hidden shrink-0 sm:block" color="#C9974A" aria-hidden />
            <p className="min-w-0 flex-1 leading-snug">
                <span className="font-semibold">This is a preview.</span>{' '}
                <span className="hidden sm:inline">Your site comes with a full booking system: online booking, your calendar and reminders. </span>
                Press <span className="font-semibold">Publish</span> to create your free account, put it live and start taking bookings.
            </p>
            <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={onEdit} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium" style={{ border: '1px solid rgba(255,255,255,.3)' }}>
                    <Pencil size={12} /> Services &amp; hours
                </button>
            </div>
        </div>
    )
}
