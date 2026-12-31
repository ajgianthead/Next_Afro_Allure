// Feature-by-feature comparison of Starter and Growth (/pricing).
import { PLAN_BREAKDOWN, type PlanCell } from '@/features/billing/planBreakdown'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const RED = '#FC6161'
const SERIF = "'Fraunces', 'Times New Roman', serif"

function Cell({ value, label }: { value: PlanCell; label: string }) {
    if (value === true) return <span aria-label={`Included on ${label}`} style={{ color: RED, fontWeight: 700 }}>✓</span>
    if (value === false) return <span aria-label={`Not on ${label}`} style={{ color: '#C9C2B8' }}>—</span>
    return <span style={{ fontSize: 13, color: INK }}>{value}</span>
}

export function PlanComparison() {
    return (
        <section className="aa-section" style={{ padding: '0 56px 90px' }} data-testid="plan-comparison">
            <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                <h2 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 'clamp(28px, 3.2vw, 40px)', letterSpacing: '-.02em', margin: '0 0 24px' }}>
                    Everything in each plan
                </h2>
                <div style={{ background: '#fff', border: `1px solid ${LINE}`, borderRadius: 20, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                        <thead>
                            <tr style={{ background: '#FAF7F2' }}>
                                <th scope="col" style={{ textAlign: 'left', padding: '14px 20px', fontWeight: 600 }}>Feature</th>
                                <th scope="col" style={{ width: '22%', padding: '14px 12px', fontWeight: 600 }}>Starter</th>
                                <th scope="col" style={{ width: '24%', padding: '14px 12px', fontWeight: 600, color: '#C83737' }}>Growth</th>
                            </tr>
                        </thead>
                        {PLAN_BREAKDOWN.map(group => (
                            <tbody key={group.title}>
                                <tr>
                                    <th scope="colgroup" colSpan={3} style={{ textAlign: 'left', padding: '18px 20px 8px', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: MUTED, fontWeight: 600 }}>
                                        {group.title}
                                    </th>
                                </tr>
                                {group.rows.map(row => (
                                    <tr key={row.feature} style={{ borderTop: `1px solid ${LINE}` }}>
                                        <th scope="row" style={{ textAlign: 'left', padding: '12px 20px', fontWeight: 400, color: INK, lineHeight: 1.4 }}>{row.feature}</th>
                                        <td style={{ textAlign: 'center', padding: '12px' }}><Cell value={row.starter} label="Starter" /></td>
                                        <td style={{ textAlign: 'center', padding: '12px' }}><Cell value={row.growth} label="Growth" /></td>
                                    </tr>
                                ))}
                            </tbody>
                        ))}
                    </table>
                </div>
            </div>
        </section>
    )
}
