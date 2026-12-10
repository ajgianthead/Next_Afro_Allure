'use server'

import { guardPublicAction } from '@/lib/abuse/guard'
import { Resend } from 'resend'
import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { BusinessUser } from '@lib/businessUser/BusinessUser'
import WelcomeEmail from '../../../../emails/welcome'
import SetPasswordEmail from '../../../../emails/set-password'

const FROM = 'AfroAllure <noreply@reminder.afroallure.co>'

export async function createAdFunnelUser(
    email: string,
    businessName: string,
    turnstileToken: string | null = null
): Promise<{ error: string } | { success: true }> {
    // Creates an account and emails any address: bot check + per-IP limit.
    const blocked = await guardPublicAction('signup', { turnstileToken, perIp: { max: 5, window: '1 h' } })
    if (blocked) return { error: blocked }
    const trimmedEmail = email.trim().toLowerCase()
    const trimmedName = businessName.trim()

    if (!trimmedEmail || !trimmedName) {
        return { error: 'Business name and email are required.' }
    }

    // Generate a random temp password the user will never see
    const tempPassword = crypto.randomUUID() + crypto.randomUUID()

    const supabase = await createClient()

    try {
        const created = await BusinessUser.create(supabase, trimmedEmail, tempPassword, trimmedName)
        await createAdminClient().from('business_users').update({ account_source: 'dm_ad' } as any).eq('business_id', created.id)
    } catch (err: any) {
        return { error: err.message ?? 'Could not create your account. Please try again.' }
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: tempPassword,
    })
    if (signInError) {
        return { error: 'Account created. Log in at afroallure.co/login to continue.' }
    }

    // Tag user as coming from the ad funnel and needing password setup
    await supabase.auth.updateUser({
        data: { needs_password_setup: true, signup_source: 'dm_booking_ad' },
    })

    const firstName = trimmedName.split(' ')[0]

    // Recovery link for password setup. It lasts as long as Supabase's email
    // OTP expiry (Authentication → Providers → Email; 24 hours in prod).
    const adminClient = createAdminClient()
    const { data: linkData } = await adminClient.auth.admin.generateLink({
        type: 'recovery',
        email: trimmedEmail,
    })
    // Same landing route as the Supabase reset email (/auth/confirm), which
    // verifies the token itself. Supabase's own action_link would hand back
    // tokens /auth/callback can't read.
    const hashedToken = linkData?.properties?.hashed_token
    const recoveryUrl: string | null = hashedToken
        ? `${process.env.NEXT_PUBLIC_BASE_URL}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=recovery&next=/set-password`
        : null

    // Fire emails without blocking the redirect
    const resend = new Resend(process.env.RESEND_API_KEY)

    resend.emails.send({
        from: FROM,
        to: trimmedEmail,
        subject: "You're in — AfroAllure is set up and ready",
        react: WelcomeEmail({ firstName }),
    }).catch(console.error)

    if (recoveryUrl) {
        resend.emails.send({
            from: FROM,
            to: trimmedEmail,
            subject: 'Set your AfroAllure password',
            react: SetPasswordEmail({ firstName, setPasswordUrl: recoveryUrl }),
        }).catch(console.error)
    }

    return { success: true }
}
