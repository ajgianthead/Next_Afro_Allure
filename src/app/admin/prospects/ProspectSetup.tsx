'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { SetupModal } from '@/features/freeSite/components/SetupModal'
import { emptyGuestSetup, type GuestSetup, type GuestStep } from '@/features/freeSite/guestSite'
import { createProspectAction, saveProspectSetupAction } from '@/features/prospects/server/actions'

/**
 * The /free-booking setup (name, location, hours, services) for a prospect
 * site: new (no `id`), then on to the builder; or editing an existing one's
 * details, then back to its page.
 */
export function ProspectSetup({ id, initial }: { id?: string; initial?: GuestSetup }) {
    const router = useRouter()
    const [setup, setSetup] = useState<GuestSetup>(() => initial ?? emptyGuestSetup())
    const [step, setStep] = useState<GuestStep>('business')
    const back = id ? `/admin/prospects/${id}` : '/admin/prospects'

    async function done() {
        if (id) {
            const r = await saveProspectSetupAction(id, setup)
            if (!r.ok) { toast.error(r.error); return }
            router.push(back)
            router.refresh()
            return
        }
        const r = await createProspectAction({ setup, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })
        if (!r.ok) { toast.error(r.error); return }
        router.push(`/admin/prospects/${r.data.id}/website`)
    }

    return (
        <SetupModal
            setup={setup}
            step={step}
            // The intro is for stylists at /free-booking; going back to it leaves instead.
            onStep={s => (s === 'intro' ? router.push(back) : setStep(s))}
            onChange={setSetup}
            onDone={done}
            onCancel={id ? () => router.push(back) : undefined}
            loginHref="/admin"
        />
    )
}
