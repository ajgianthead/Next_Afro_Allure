'use client'

import { releaseMonth, type Release } from '../releases'
import { UpdateBody } from './UpdateBody'
import { primaryButton, UpdateDialog } from './UpdateDialog'

/** The newest update, shown once on its own and any time from Help & Tours. */
export function WhatsNewDialog({ release, open, onClose }: { release: Release; open: boolean; onClose: () => void }) {
    return (
        <UpdateDialog
            open={open}
            onClose={onClose}
            eyebrow={`What’s new · ${releaseMonth(release.publishedAt)}`}
            title={release.title}
            intro={release.intro}
            footer={<button type="button" onClick={onClose} className={primaryButton} style={{ backgroundColor: '#FC6161', color: '#0F0E0E' }}>Got it</button>}
        >
            <UpdateBody markup={release.body} onNavigate={onClose} />
        </UpdateDialog>
    )
}
