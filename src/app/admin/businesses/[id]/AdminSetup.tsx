'use client'

// Done-for-you setup: the admin fills in a business's location, hours,
// services, booking rules and deposit with the same screens the owner's
// welcome setup uses, saved to that business (checked as admin on the server).

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { EMPTY_ADDRESS, validateBusinessAddress, type AddressErrors, type BusinessAddress } from '@/lib/businessAddress'
import type { PlanType } from '@/lib/beta'
import { createDefaultAvailability, type AvailabilityData } from '@/features/availability/utils'
import type { ServiceData } from '@/features/services/types'
import {
    getWelcomeSetupAction, saveWelcomeHoursAction, saveWelcomeLocationAction, saveWelcomePoliciesAction, saveWelcomeServicesAction,
    type WelcomePolicy,
} from '@/features/welcomeSetup/server/actions'
import { isUntouchedExampleService, scheduleProblem } from '@/features/welcomeSetup/progress'
import { blankDraft, draftFromService, draftPayload, draftProblem, type ServiceDraft } from '@/features/welcomeSetup/serviceDrafts'
import { LocationStep } from '@/features/welcomeSetup/components/steps/LocationStep'
import { HoursStep } from '@/features/welcomeSetup/components/steps/HoursStep'
import { ServicesStep } from '@/features/welcomeSetup/components/steps/ServicesStep'
import { PoliciesStep } from '@/features/welcomeSetup/components/steps/PoliciesStep'
import { StepsOutsideDialog } from '@/features/welcomeSetup/components/shared'
import { getDepositAction, getSchedulingAction, saveDepositAction, saveSchedulingAction, type AdminSchedulingData, type DepositSetting } from '@/features/admin/server/actions'
import '@/components/ui/controls.css'
import { SchedulingSettings } from '@/features/availability/components/SchedulingSettings'
import { ADMIN, buttonStyle } from '../../ui'

type Section = 'services' | 'hours' | 'deposit' | 'policies' | 'scheduling' | 'location'

const SECTIONS: { key: Section; label: string }[] = [
    { key: 'services', label: 'Services' },
    { key: 'hours', label: 'Hours' },
    { key: 'deposit', label: 'Deposit' },
    { key: 'policies', label: 'Booking rules' },
    { key: 'scheduling', label: 'Scheduling' },
    { key: 'location', label: 'Location' },
]

const realServices = (services: ServiceData[]) => services.filter(s => !isUntouchedExampleService(s))

export function AdminSetup({ businessId, done }: { businessId: string; done: Partial<Record<Section, boolean>> }) {
    const router = useRouter()
    const [section, setSection] = useState<Section>('services')
    const [loaded, setLoaded] = useState(false)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
    const [saved, setSaved] = useState(done)

    const [planType, setPlanType] = useState<PlanType>('STARTER')
    const [address, setAddress] = useState<BusinessAddress>(EMPTY_ADDRESS)
    const [addressErrors, setAddressErrors] = useState<AddressErrors>({})
    const [schedules, setSchedules] = useState<AvailabilityData[]>([])
    const savedScheduleIds = useRef<string[]>([])
    const [drafts, setDrafts] = useState<ServiceDraft[]>([])
    const [openServiceId, setOpenServiceId] = useState<string | null>(null)
    const [showServiceProblems, setShowServiceProblems] = useState(false)
    const knownServiceIds = useRef<string[]>([])
    const [policy, setPolicy] = useState<WelcomePolicy>({ cancelDayLimit: 0, rescheduleDayLimit: 0, rescheduleLimit: 0, bookAheadValue: '1 month', readBeforeBooking: '' })
    const [deposit, setDeposit] = useState<DepositSetting>({ enabled: false, type: 'flat', value: 25 })
    // Scheduling (smart start times, day rules, limits, rest), with the owner's preview.
    const [scheduling, setScheduling] = useState<AdminSchedulingData | null>(null)

    const load = async () => {
        setLoadError(null)
        const [res, dep, sched] = await Promise.all([
            getWelcomeSetupAction(businessId).catch(() => null),
            getDepositAction(businessId).catch(() => null),
            getSchedulingAction(businessId).catch(() => null),
        ])
        if (!res?.ok) {
            setLoadError(res?.error ?? 'Could not load this business.')
            return
        }
        const data = res.data
        setPlanType(data.planType)
        setAddress({ ...EMPTY_ADDRESS, ...(data.address ?? {}) })
        const loadedSchedules = data.schedules.length ? data.schedules : [{ ...createDefaultAvailability(), name: 'Regular hours' }]
        setSchedules(loadedSchedules)
        savedScheduleIds.current = data.schedules.map(s => s.id)
        const services = realServices(data.services)
        knownServiceIds.current = services.map(s => s.id)
        if (services.length) setDrafts(services.map(draftFromService))
        else {
            const first = blankDraft(loadedSchedules[0].id)
            setDrafts([first])
            setOpenServiceId(first.form.id)
        }
        setPolicy(data.policy)
        if (dep?.ok) setDeposit(dep.data)
        if (sched?.ok) setScheduling(sched.data)
        setLoaded(true)
    }

    useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [businessId])

    const run = async (key: Section, save: () => Promise<string | null>) => {
        setSaving(true)
        setMsg(null)
        try {
            const problem = await save()
            if (problem) setMsg({ ok: false, text: problem })
            else {
                setSaved(prev => ({ ...prev, [key]: true }))
                setMsg({ ok: true, text: 'Saved.' })
                router.refresh()
            }
        } catch {
            setMsg({ ok: false, text: 'Something went wrong. Please try again.' })
        } finally {
            setSaving(false)
        }
    }

    const save: Record<Section, () => void> = {
        services: () => run('services', async () => {
            setShowServiceProblems(true)
            if (!drafts.length) return 'Add at least one service.'
            const withProblem = drafts.find(d => draftProblem(d))
            if (withProblem) {
                setOpenServiceId(withProblem.form.id)
                return `${withProblem.form.name.trim() || 'A service'}: ${draftProblem(withProblem)}`
            }
            const res = await saveWelcomeServicesAction(drafts.map(draftPayload), knownServiceIds.current, businessId)
            if (!res.ok) return res.error
            const services = realServices(res.data)
            knownServiceIds.current = services.map(s => s.id)
            setDrafts(services.map(draftFromService))
            setOpenServiceId(null)
            return null
        }),
        hours: () => run('hours', async () => {
            for (const schedule of schedules) {
                const problem = scheduleProblem(schedule)
                if (problem) return schedules.length > 1 ? `${schedule.name || 'A schedule'}: ${problem}` : problem
            }
            const removed = savedScheduleIds.current.filter(id => !schedules.some(s => s.id === id))
            const res = await saveWelcomeHoursAction(schedules, removed, businessId)
            if (!res.ok) return res.error
            setSchedules(res.data)
            savedScheduleIds.current = res.data.map(s => s.id)
            const ids = new Set(res.data.map(s => s.id))
            setDrafts(prev => prev.map(d => (ids.has(d.form.availability) ? d : { ...d, form: { ...d.form, availability: res.data[0].id } })))
            return null
        }),
        deposit: () => run('deposit', async () => {
            const res = await saveDepositAction(businessId, deposit)
            return res.ok ? null : res.error
        }),
        policies: () => run('policies', async () => {
            const res = await saveWelcomePoliciesAction(policy, businessId)
            return res.ok ? null : res.error
        }),
        scheduling: () => run('scheduling', async () => {
            if (!scheduling) return 'Scheduling couldn’t be loaded.'
            const res = await saveSchedulingAction(businessId, scheduling.scheduling)
            if (!res.ok) return res.error
            setScheduling(prev => (prev ? { ...prev, saved: prev.scheduling } : prev))
            return null
        }),
        location: () => run('location', async () => {
            const fieldErrors = validateBusinessAddress(address, { required: true })
            setAddressErrors(fieldErrors)
            if (Object.keys(fieldErrors).length > 0) return 'Please fix the highlighted fields.'
            const res = await saveWelcomeLocationAction(address, '', businessId)
            if (!res.ok) {
                setAddressErrors(res.fieldErrors ?? {})
                return res.error
            }
            return null
        }),
    }

    if (!loaded) {
        return (
            <div className="flex items-center gap-3 text-sm" style={{ color: ADMIN.muted }}>
                {loadError ? <><span style={{ color: ADMIN.red }}>{loadError}</span><button type="button" onClick={load} className="underline">Try again</button></> : <><Loader2 size={16} className="animate-spin" /> Loading setup…</>}
            </div>
        )
    }

    return (
        <div data-controls="" className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Setup sections">
                {SECTIONS.map(s => (
                    <button key={s.key} type="button" role="tab" aria-selected={section === s.key} onClick={() => { setSection(s.key); setMsg(null) }}
                        className="text-xs px-3 py-1.5 rounded-full flex items-center gap-1.5"
                        style={section === s.key ? { backgroundColor: ADMIN.cream, color: ADMIN.bg } : { backgroundColor: ADMIN.field, color: ADMIN.muted, border: `1px solid ${ADMIN.border}` }}>
                        {saved[s.key] && <span aria-label="saved" style={{ color: ADMIN.green }}>✓</span>}
                        {s.label}
                    </button>
                ))}
            </div>

            {/* The owner's own setup screens, on a light panel. */}
            <StepsOutsideDialog>
            <div className="rounded-xl p-4 sm:p-5" style={{ backgroundColor: '#FFFFFF', color: '#1A1818' }}>
                {section === 'services' && (
                    <ServicesStep drafts={drafts} schedules={schedules} openId={openServiceId} showProblems={showServiceProblems}
                        onOpen={setOpenServiceId} onChange={next => { setDrafts(next); setMsg(null) }} />
                )}
                {section === 'hours' && <HoursStep schedules={schedules} planType={planType} onChange={setSchedules} />}
                {section === 'policies' && <PoliciesStep policy={policy} onChange={setPolicy} />}
                {section === 'scheduling' && (scheduling ? (
                    <SchedulingSettings
                        value={scheduling.scheduling}
                        onChange={next => { setScheduling(prev => (prev ? { ...prev, scheduling: next } : prev)); setMsg(null) }}
                        growth={scheduling.growth}
                        saved={scheduling.saved}
                        services={scheduling.services}
                        availabilities={scheduling.availabilities}
                        timezone={scheduling.timezone}
                        onUpgrade={() => setMsg({ ok: false, text: 'That option comes with Growth. Change this business’s plan first.' })}
                    />
                ) : <p className="text-sm">Scheduling couldn’t be loaded.</p>)}
                {section === 'location' && (
                    <LocationStep address={address} errors={addressErrors} onChange={(key, value) => { setAddress(prev => ({ ...prev, [key]: value })); setMsg(null) }} />
                )}
                {section === 'deposit' && <DepositEditor deposit={deposit} onChange={setDeposit} />}
            </div>
            </StepsOutsideDialog>

            <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={save[section]} disabled={saving} className="text-sm px-4 py-2 rounded-lg font-medium disabled:opacity-50 flex items-center gap-2" style={buttonStyle(true)}>
                    {saving && <Loader2 size={14} className="animate-spin" />}
                    Save {SECTIONS.find(s => s.key === section)!.label.toLowerCase()}
                </button>
                {msg && <span className="text-sm" role="status" style={{ color: msg.ok ? ADMIN.green : ADMIN.red }}>{msg.text}</span>}
            </div>
        </div>
    )
}

function DepositEditor({ deposit, onChange }: { deposit: DepositSetting; onChange: (d: DepositSetting) => void }) {
    const pill = (on: boolean): React.CSSProperties => on
        ? { backgroundColor: '#1A1818', color: '#FFFFFF', border: '1px solid #1A1818' }
        : { backgroundColor: '#FFFFFF', color: '#1A1818', border: '1px solid #E8E2D6' }
    return (
        <div className="flex flex-col gap-4 text-sm">
            <div>
                <p className="font-semibold text-base">Deposit</p>
                <p className="text-xs mt-1" style={{ color: '#6F6863' }}>Clients pay this when they book, and it comes off their total. Card payments need the owner to connect Stripe.</p>
            </div>
            <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => onChange({ ...deposit, enabled: false })} className="px-3 py-1.5 rounded-full text-xs" style={pill(!deposit.enabled)}>No deposit</button>
                <button type="button" onClick={() => onChange({ ...deposit, enabled: true, type: 'flat', value: deposit.type === 'flat' ? deposit.value : 25 })} className="px-3 py-1.5 rounded-full text-xs" style={pill(deposit.enabled && deposit.type === 'flat')}>Flat amount</button>
                <button type="button" onClick={() => onChange({ ...deposit, enabled: true, type: 'percent', value: deposit.type === 'percent' ? deposit.value : 20 })} className="px-3 py-1.5 rounded-full text-xs" style={pill(deposit.enabled && deposit.type === 'percent')}>Percent of the service</button>
            </div>
            {deposit.enabled && (
                <div className="flex items-center gap-2">
                    {deposit.type === 'flat' && <span>$</span>}
                    <label htmlFor="admin-deposit" className="sr-only">Deposit amount</label>
                    <input id="admin-deposit" type="number" min={1} step={deposit.type === 'flat' ? '0.01' : '1'} max={deposit.type === 'percent' ? 100 : undefined}
                        value={Number.isFinite(deposit.value) ? deposit.value : ''} onChange={e => onChange({ ...deposit, value: parseFloat(e.target.value) })}
                        className="w-28 rounded-lg px-3 py-2 outline-none" style={{ border: '1px solid #E8E2D6' }} />
                    {deposit.type === 'percent' && <span>%</span>}
                </div>
            )}
        </div>
    )
}
