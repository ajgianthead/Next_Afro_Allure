// Lifetime access: invite-only, granted from the admin to creators who make
// content with AfroAllure. Growth for good with no subscription; they pay only
// card processing and the instant payout fee. Never mentioned on public pages.

export const LIFETIME_STATUS = 'lifetime'

export const isLifetime = (subscriptionStatus: string | null | undefined) => subscriptionStatus === LIFETIME_STATUS
