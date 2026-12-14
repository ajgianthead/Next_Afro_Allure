// Renders the client emails with the Braids by Kayla demo's details to HTML,
// for marketing screenshots (scripts/seed-demo-business.ts is the demo).
// Nothing is sent. Usage: npx tsx scripts/render-demo-emails.tsx <out-dir>
import * as React from 'react'
import fs from 'fs'
import path from 'path'
import { render } from '@react-email/render'
import LoyaltyUpdateEmail from '../emails/loyalty-update'
import ReferralInviteEmail from '../emails/referral-invite'
import ReminderClient from '../emails/reminder-client'
import RebookReminderEmail from '../emails/rebook-reminder'
import { formatWhen, payLink, smsTemplates } from '../src/lib/sms/templates'

const out = process.argv[2] ?? 'demo-emails'
fs.mkdirSync(out, { recursive: true })

const BUSINESS = 'Braids by Kayla'
const SITE = 'https://braidsbykayla.afroallure.co'

const emails: Record<string, React.ReactElement> = {
    'loyalty-progress': <LoyaltyUpdateEmail clientFirstName="Nia" businessName={BUSINESS} bookingUrl={`${SITE}/book`} rewardText="$20 off"
        newRewards={[]} remainingText="2 more visits" stamps={{ filled: 3, total: 5 }} rebookBonus={false} />,
    'loyalty-earned': <LoyaltyUpdateEmail clientFirstName="Keisha" businessName={BUSINESS} bookingUrl={`${SITE}/book`} rewardText="$20 off"
        newRewards={[{ code: 'KAYLA-20-QX7M', expiresOn: 'June 12, 2027' }]} remainingText="5 more visits" stamps={{ filled: 5, total: 5 }} rebookBonus={false} />,
    'referral-invite': <ReferralInviteEmail clientFirstName="Bri" businessName={BUSINESS} offer="Give $10 off, get $10 off"
        shareUrl={`${SITE}/book?ref=BRI-7F3K`} rewardsUrl={`${SITE}/refer`} newReward={null} />,
    'referral-earned': <ReferralInviteEmail clientFirstName="Bri" businessName={BUSINESS} offer="Give $10 off, get $10 off"
        shareUrl={`${SITE}/book?ref=BRI-7F3K`} rewardsUrl={`${SITE}/refer`}
        newReward={{ code: 'KAYLA-10-B8RT', rewardText: '$10 off', friendName: 'Sasha', expiresOn: 'June 12, 2027' }} />,
    'reminder': <ReminderClient socials={{ instagram: 'https://instagram.com/braidsbykayla' }} serviceName="Knotless Braids — Medium · Mid-back"
        clientData={{ firstName: 'Tamara', lastName: 'Glover' }}
        businessData={{ id: 'demo', name: BUSINESS, businessAddress: '725 Ponce de Leon Ave NE, Suite 210, Atlanta, GA 30306' }}
        appointmentData={{ id: 'demo', start: '2026-12-15T15:00:00.000Z', end: '2026-12-15T22:00:00.000Z' }}
        prep={{ instructions: 'Please arrive with your hair prepped so we can start on time.', checklist: ['Hair washed and fully dry', 'Hair detangled and blown out', 'No heavy oils or product'] }} />,
    'rebook': <RebookReminderEmail clientFirstName="Maya" businessName={BUSINESS} serviceName="Knotless Braids" sinceText="8 weeks" bookingUrl={`${SITE}/book`} />,
}

// The client's texts, worded by the real SMS templates, as a plain message thread.
function textsPage(): string {
    const when = formatWhen('2026-12-15T15:00:00.000Z', 'America/New_York')
    const service = 'Knotless Braids'
    const msgs: [string, string][] = [
        ['Fri, Dec 11', smsTemplates.clientConfirmation({ business: BUSINESS, service, when })],
        ['Mon, Dec 14', smsTemplates.clientReminder({ business: BUSINESS, service, when, kind: 'day' })],
        ['Tue, Dec 15 · 9:00 AM', smsTemplates.clientReminder({ business: BUSINESS, service, when, kind: 'hour' })],
        ['Tue, Dec 15 · 4:45 PM', smsTemplates.clientPaymentLink({ business: BUSINESS, service, url: payLink(SITE, 'a7k2m9') })],
    ]
    const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
    const linkify = (s: string) => esc(s).replace(/(https?:\/\/\S+)/g, '<u>$1</u>')
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body { margin: 0; background: #fff; font: 15px/1.38 -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif; color: #1A1818; }
  .top { padding: 54px 16px 12px; text-align: center; border-bottom: 1px solid #EEE; background: #FAFAFA; }
  .avatar { width: 46px; height: 46px; border-radius: 50%; margin: 0 auto 6px; background: #0F0E0E; color: #C9974A; display: flex; align-items: center; justify-content: center; font: 600 17px Georgia, serif; }
  .name { font-size: 12px; color: #6F6863; }
  .thread { padding: 10px 14px 24px; }
  .stamp { text-align: center; font-size: 11px; color: #8E8E93; margin: 16px 0 6px; }
  .bubble { max-width: 78%; background: #E9E9EB; border-radius: 18px; padding: 9px 13px; margin: 0 0 4px; overflow-wrap: anywhere; }
</style></head><body>
<div class="top"><div class="avatar">BK</div><div class="name">Braids by Kayla</div></div>
<div class="thread">${msgs.map(([t, m]) => `<div class="stamp">${t}</div><div class="bubble">${linkify(m)}</div>`).join('')}</div>
</body></html>`
}

;(async () => {
    for (const [name, el] of Object.entries(emails)) {
        const html = await render(el)
        fs.writeFileSync(path.join(out, `${name}.html`), html)
        console.log('rendered', name)
    }
    fs.writeFileSync(path.join(out, 'texts.html.txt'), textsPage())
    console.log('rendered texts')
})()
