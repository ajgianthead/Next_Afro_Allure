'use client'

import { Check } from 'lucide-react'

/** A checkbox for the signup agreements (terms, privacy, marketing emails). */
export function AgreementCheckbox({
    id,
    checked,
    onChange,
    disabled,
    children,
}: {
    id: string
    checked: boolean
    onChange: (v: boolean) => void
    disabled?: boolean
    children: React.ReactNode
}) {
    return (
        <label
            htmlFor={id}
            className="flex items-start gap-3 cursor-pointer select-none"
            style={{ opacity: disabled ? 0.5 : 1 }}
        >
            <button
                id={id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className="shrink-0 flex items-center justify-center rounded-md transition-colors mt-0.5"
                style={{
                    width: 18,
                    height: 18,
                    border: checked ? 'none' : '1.5px solid #C9974A',
                    backgroundColor: checked ? '#C9974A' : 'transparent',
                }}
            >
                {checked && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
            </button>
            <span className="text-xs leading-relaxed" style={{ color: '#6F6863' }}>
                {children}
            </span>
        </label>
    )
}
