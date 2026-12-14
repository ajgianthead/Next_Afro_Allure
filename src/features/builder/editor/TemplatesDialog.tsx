'use client'

import { Suspense, useEffect, useState } from 'react'
import { Loader2, X } from 'lucide-react'
import { LUXURY_STARTERS, starterPage, type StarterId } from '../presets'
import { usePuck, useEditor } from './EditorContext'
import { StarterPicker, TEMPLATE_STARTERS } from './StarterPicker'

/** Luxury starters first, then the six templates. */
const STARTERS = [...LUXURY_STARTERS, ...TEMPLATE_STARTERS]

/** "Templates": swap the whole page for a starter page (luxury starters or the six templates). Undo brings the old page back. */
export function TemplatesDialog({ onClose }: { onClose: () => void }) {
    const { info, site } = useEditor()
    const dispatch = usePuck(s => s.dispatch)
    const [picked, setPicked] = useState<StarterId | null>(null)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    const apply = () => {
        if (!picked) return
        dispatch({ type: 'setData', data: starterPage(picked, info, site) as any, recordHistory: true })
        dispatch({ type: 'setUi', ui: { itemSelector: null } })
        onClose()
    }

    return (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-label="Templates" onClick={e => e.stopPropagation()}
                className="bld flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
                <header className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--b-line)', background: '#fff' }}>
                    <div>
                        <h2 className="text-[16px] font-semibold">Start from a template</h2>
                        <p className="text-[12px]" style={{ color: 'var(--b-muted)' }}>Each one is a full page you can change section by section.</p>
                    </div>
                    <button type="button" className="bld-icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button>
                </header>
                <div className="overflow-y-auto p-4">
                    <Suspense fallback={<div className="flex h-80 items-center justify-center"><Loader2 className="animate-spin" style={{ color: 'var(--b-muted)' }} /></div>}>
                        <StarterPicker info={info} site={site} selected={picked} onPick={setPicked} previewHeight={320} starters={STARTERS} />
                    </Suspense>
                </div>
                <footer className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between" style={{ borderTop: '1px solid var(--b-line)', background: '#fff' }}>
                    <p className="text-[12px]" style={{ color: 'var(--b-muted)' }}>This replaces the page you’re editing. Undo brings it back.</p>
                    <button type="button" className="bld-btn" data-primary="" disabled={!picked} onClick={apply}>
                        {picked ? `Use ${STARTERS.find(t => t.id === picked)?.name ?? 'this template'}` : 'Pick a template'}
                    </button>
                </footer>
            </div>
        </div>
    )
}
