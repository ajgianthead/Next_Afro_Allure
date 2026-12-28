'use client'

import { EXPIRY_CHOICES, type ExpiryDays } from '@/features/claimExpiry/expiry'
import { ADMIN } from '../ui'

/** 7 / 14 / 30 days (and optionally Never) as a row of choices. */
export function ExpiryPicker({ value, onChange, allowNever = false }: { value: ExpiryDays | null; onChange: (v: ExpiryDays | null) => void; allowNever?: boolean }) {
    const options: (ExpiryDays | null)[] = [...EXPIRY_CHOICES, ...(allowNever ? [null] : [])]
    return (
        <div role="radiogroup" aria-label="Expires after" className="flex flex-wrap gap-2">
            {options.map(d => {
                const on = value === d
                return (
                    <button key={d ?? 'never'} type="button" role="radio" aria-checked={on} onClick={() => onChange(d)}
                        className="text-sm px-3 py-1.5 rounded-lg"
                        style={{ border: `1px solid ${on ? ADMIN.cream : ADMIN.border}`, backgroundColor: on ? ADMIN.field : 'transparent', color: on ? ADMIN.cream : ADMIN.muted }}>
                        {d === null ? 'Never' : `${d} days`}
                    </button>
                )
            })}
        </div>
    )
}
