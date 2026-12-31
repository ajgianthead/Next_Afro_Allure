'use client'

import { Coffee, Plus, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { toTimeString, type TimeRange } from '../utils'

const DEFAULT_BREAK: TimeRange = { start: { hour: 12, minute: 0 }, end: { hour: 13, minute: 0 } }

const toPoint = (v: string) => {
    const [hour, minute] = v.split(':').map(Number)
    return Number.isFinite(hour) && Number.isFinite(minute) ? { hour, minute } : null
}

/** Breaks inside a day's hours (lunch, school run): clients can't book into them. */
export function BreaksEditor({ breaks, onChange, label = 'Breaks' }: {
    breaks: TimeRange[]
    onChange: (breaks: TimeRange[]) => void
    label?: string
}) {
    const update = (i: number, part: 'start' | 'end', v: string) =>
        onChange(breaks.map((b, j) => (j === i ? { ...b, [part]: toPoint(v) } : b)))
    const bad = (b: TimeRange) => !!b.start && !!b.end && toTimeString(b.end) <= toTimeString(b.start)

    return (
        <div className="ml-9 mt-2 flex flex-col gap-1.5" data-testid="breaks-editor">
            {breaks.map((b, i) => (
                <div key={i} className="flex items-center gap-2">
                    <Coffee className="size-3.5 flex-none text-muted-foreground" aria-hidden />
                    <span className="w-12 text-xs text-muted-foreground">Break</span>
                    <Input type="time" aria-label={`${label} ${i + 1} start`} value={toTimeString(b.start)} onChange={e => update(i, 'start', e.target.value)}
                        className="min-w-0 max-w-32 flex-1 px-2 text-sm sm:w-28 sm:flex-none" />
                    <span className="text-sm text-muted-foreground">–</span>
                    <Input type="time" aria-label={`${label} ${i + 1} end`} value={toTimeString(b.end)} onChange={e => update(i, 'end', e.target.value)}
                        className="min-w-0 max-w-32 flex-1 px-2 text-sm sm:w-28 sm:flex-none" />
                    <Button variant="ghost" size="sm" className="px-2" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(breaks.filter((_, j) => j !== i))}>
                        <X className="size-4" />
                    </Button>
                    {bad(b) && <span className="text-xs text-destructive">Ends before it starts</span>}
                </div>
            ))}
            <button type="button" onClick={() => onChange([...breaks, { ...DEFAULT_BREAK }])}
                className="flex items-center gap-1 self-start text-xs font-medium text-muted-foreground hover:text-foreground">
                <Plus className="size-3.5" /> Add a break
            </button>
        </div>
    )
}
