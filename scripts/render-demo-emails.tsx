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

;(async () => {
    for (const [name, el] of Object.entries(emails)) {
        const html = await render(el)
        fs.writeFileSync(path.join(out, `${name}.html`), html)
        console.log('rendered', name)
    }
})()
