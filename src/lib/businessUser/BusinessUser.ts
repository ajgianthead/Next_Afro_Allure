import { recordTermsAgreement } from '@/features/updates/server/record'
import { effectivePlanType } from '@/lib/beta'
import { resolveTimezone } from "@/lib/timezone";
import { createClient } from "@/app/utils/supabase/server";
import { createAdminClient } from "@/app/utils/supabase/admin";
import { Database } from "../../../lib/database.types";
import { stripe } from '../stripe/stripeClient'
import { Time } from "@internationalized/date";
import { SupabaseClient } from "@supabase/supabase-js";
import { createStripeCustomer } from "@lib/stripe/createStripeCustomer";
import { createStripeAccount } from "@lib/stripe/createStripeAccount";
import { UserAuth } from "@lib/auth/UserAuth";
import { Availability } from "@/features/availability/server/models/Availability";
import { Service } from "@lib/service/Service";
import { BusinessPolicy } from "@lib/businessPolicy/BusinessPolicy";
import { createStripeOnboardingLink } from "@lib/stripe/createStripeOnboardingLink";
import { RESERVED_SUBDOMAINS, SLUG_MIN_LENGTH, slugify, validateSlug } from "@/lib/businessSlug";
import { heldByProspect } from "@/features/prospects/server/holds";
import { Client } from "@lib/clients/Client";
import { Appointment } from "@/features/manualBooking/server/models/Appointment";
import { Notification } from "@lib/notifications/Notification";
import { Resend } from "resend";
import FounderNotification from "../../../emails/FounderNotification";

export interface BusinessType {
    id: string,
    name: string,
    email: string,
    stripeAccountId: string,
    stripeCustomerId: string,
    completedStripeOnboarding: boolean,
    completedOnboarding: boolean,
    urlName: string,
    currentOnboardingLink: string,
    accountSettings: AccountSettings,
    planType: 'STARTER' | 'GROWTH',
    hadTrial: boolean,
    publishedSite: boolean,
    paymentMethodConfigId: string
}

export type PublicBusinessType = Pick<BusinessType, 'id' | 'name' | 'email' | 'urlName' | 'stripeAccountId' | 'planType'> & {
    /** The timezone the business's hours are written in. */
    timezone: string
    /** Stripe is set up, so cards can be saved and charged. */
    stripeReady?: boolean
}

interface AccountSettings {
    business_address: {
        no_address: boolean
        line_1: string
        line_2: string
        city: string
        state: string
        zip_code: string
    },
    notifications: {
        email: boolean
        email_24: boolean
        email_1: boolean
    },
    app_reminders: {
        email_24: boolean,
        email_1: boolean
    }
}

export class BusinessUser {
    constructor(
        public id: string,
        public name: string,
        public email: string,
        public stripeAccountId: string,
        public stripeCustomerId: string,
        public completedStripeOnboarding: boolean,
        public completedOnboarding: boolean,
        public urlName: string,
        public currentOnboardingLink: string,
        public accountSettings: AccountSettings,
        public planType: 'STARTER' | 'GROWTH',
        public hadTrial: boolean,
        public publishedSite: boolean,
        public paymentMethodConfigId: string
    ) { }

    private static async businessNameExists(name: string, supabase: SupabaseClient<Database>): Promise<boolean> {
        const { data } = await supabase.from('business_users').select().eq('business_name', name).maybeSingle()
        return data !== null
    }

    /**
     * Subdomain-safe, unique url_name for a new business ("Kayla's Braids" →
     * "kaylas-braids", then "kaylas-braids-2", … if taken).
     */
    private static async uniqueUrlName(name: string, supabase: SupabaseClient<Database>): Promise<string> {
        let base = slugify(name).slice(0, 56).replace(/-+$/g, '')
        if (base.length < SLUG_MIN_LENGTH) base = 'business'
        if (RESERVED_SUBDOMAINS.has(base)) base = `${base}-beauty`
        for (let n = 1; n < 1000; n++) {
            const candidate = n === 1 ? base : `${base}-${n}`
            if (validateSlug(candidate)) continue
            const { data: taken, error } = await supabase
                .from('business_users')
                .select('business_id')
                .eq('url_name', candidate)
                .limit(1)
            if (error) throw Error(error.message)
            if (taken && taken.length > 0) continue
            if (await heldByProspect(candidate)) continue
            // Don't hand out a name another business used to have (old links redirect there).
            // Errors are ignored so signup still works before the slug migration runs.
            const { data: legacy } = await supabase
                .from('business_users')
                .select('business_id')
                .contains('legacy_url_names', [candidate])
                .limit(1)
            if (!legacy || legacy.length === 0) return candidate
        }
        return `${base}-${Date.now().toString(36)}`
    }

    private static async emailInUse(email: string, supabase: SupabaseClient<Database>) {
        const { data } = await supabase.from('business_users').select().eq('email', email).maybeSingle()
        return data !== null
    }

    /** Only what public booking pages need — no settings, Stripe customer id or onboarding links. */
    toPublicBooking(): PublicBusinessType {
        return {
            id: this.id,
            name: this.name,
            email: this.email,
            urlName: this.urlName,
            stripeAccountId: this.stripeAccountId,
            planType: this.planType,
            timezone: resolveTimezone((this.accountSettings as any)?.timezone),
            stripeReady: !!this.completedStripeOnboarding && !!this.stripeAccountId,
        }
    }

    toClient() {
        return {
            id: this.id,
            name: this.name,
            email: this.email,
            stripeAccountId: this.stripeAccountId,
            stripeCustomerId: this.stripeCustomerId,
            completedStripeOnboarding: this.completedStripeOnboarding,
            completedOnboarding: this.completedOnboarding,
            urlName: this.urlName,
            currentOnboardingLink: this.currentOnboardingLink,
            accountSettings: this.accountSettings,
            planType: this.planType,
            hadTrial: this.hadTrial,
            publishedSite: this.publishedSite,
            paymentMethodConfigId: this.paymentMethodConfigId
        }
    }

    private static fromRow(row: Database['public']['Tables']['business_users']['Row']) {
        return new BusinessUser(
            row.business_id,
            row.business_name,
            row.email,
            row.stripe_acc_id!,
            row.stripe_customer_id!,
            row.completed_stripe_onboarding,
            row.is_onboarded,
            row.url_name,
            row.current_onboarding_link!,
            row.account_settings as unknown as AccountSettings,
            effectivePlanType(row.plan_type),
            row.had_trial,
            row.published_site,
            row.payment_method_config_id
        )
    }

    static async fetchWithUserId(supabase: SupabaseClient<Database, any>, userId: string) {
        try {
            const { data: row, error } = await supabase.from('business_users').select().eq('user_id', userId).single()
            if (error) throw Error(error.message)
            return BusinessUser.fromRow(row)
        } catch (error: any) {
            throw Error(error.message)
        }
    }

    static async create(supabase: SupabaseClient<Database, any>, email: string, password: string, name: string, marketingOptIn: boolean = false, ipAddress: string | null = null) {
        try {
            // The visitor isn't signed in yet, and row-level security only lets a
            // business touch its own rows — so the account's database records are
            // created with the service role. `supabase` is still used for auth
            // signUp so the session cookie is set on this request.
            const db = createAdminClient()
            if (await this.businessNameExists(name, db)) {
                throw Error('Business name already exists')
            }
            if (await this.emailInUse(email, db)) {
                throw Error('Email is already in use')
            }
            const user = await UserAuth.register(supabase, email, password)
            const account = await createStripeAccount()
            const customer = await createStripeCustomer(email)
            const onboardingLink = await createStripeOnboardingLink(account.id)

            const { data: businessUser } = await db.from('business_users').insert(
                {
                    business_name: name,
                    user_id: user?.id,
                    email: email,
                    stripe_acc_id: account.id,
                    default_availability: "",
                    stripe_customer_id: customer.id,
                    url_name: await this.uniqueUrlName(name, supabase),
                    current_onboarding_link: onboardingLink,
                    tos_accepted_at: new Date().toISOString(),
                    tos_ip_address: ipAddress,
                    marketing_opt_in: marketingOptIn,
                    account_settings: {
                        "app_reminders": {
                            "email_1": false,
                            "email_24": true
                        },
                        "notifications": {
                            "email": true,
                            "email_1": false,
                            "email_24": true
                        },
                        "business_address": {
                            "city": "",
                            "state": "",
                            "line_1": "",
                            "line_2": "",
                            "zip_code": "",
                            "no_address": false
                        }
                    }
                }
            ).select().maybeSingle()

            const business = businessUser!
            // They accepted the current terms on the sign-up form.
            await recordTermsAgreement({ businessId: business.business_id, userId: business.user_id!, ip: ipAddress, newAccount: true })
            const availability = await Availability.createDefault(db, business?.business_id!)
            await Service.createDefault(db, businessUser?.business_id!, Array.isArray(availability) ? availability[0].id : availability.id
            )
            const policy = await BusinessPolicy.createDefault(db, business.business_id)
            await db
                .from('business_users')
                .update({ booking_policies: policy.id })
                .eq('business_id', business.business_id)

            // New businesses start on Starter. The Growth trial starts only
            // when they choose to upgrade (see growthCheckout).

            if (process.env.FOUNDER_EMAIL) {
                try {
                    const resend = new Resend(process.env.RESEND_API_KEY)
                    await resend.emails.send({
                        from: 'AfroAllure <noreply@reminder.afroallure.co>',
                        to: process.env.FOUNDER_EMAIL,
                        subject: `New signup: ${business.business_name}`,
                        react: FounderNotification({
                            eventType: 'new_signup',
                            businessName: business.business_name,
                            email: business.email,
                            timestamp: new Date().toISOString(),
                        }),
                    })
                } catch (e) {
                    console.error('Failed to send founder new-signup notification:', e)
                }
            }

            return BusinessUser.fromRow(business)

        } catch (error: any) {
            throw Error(error.message ?? error)
        }
    }

    /**
     * An account the admin sets up for a stylist (done-for-you setup). Same
     * defaults as sign-up, but no password: the owner chooses one, and accepts
     * the terms, when they open their invite. Returns the new business id.
     */
    static async createForOwner(input: {
        email: string
        name: string
        /** Booking link name; made from the business name when empty. */
        urlName?: string
        timezone: string
        address: { line_1: string; line_2: string; city: string; state: string; zip_code: string; no_address: boolean }
        consentNote: string
    }): Promise<string> {
        const db = createAdminClient()
        if (await this.emailInUse(input.email, db)) throw Error('An account with this email already exists.')
        if (await this.businessNameExists(input.name, db)) throw Error('A business with this name already exists.')

        let urlName: string
        if (input.urlName) {
            const problem = validateSlug(input.urlName)
            if (problem) throw Error(problem)
            const { data: taken } = await db.from('business_users').select('business_id').eq('url_name', input.urlName).limit(1)
            if ((taken && taken.length > 0) || await heldByProspect(input.urlName)) throw Error('That booking link is taken.')
            urlName = input.urlName
        } else {
            urlName = await this.uniqueUrlName(input.name, db)
        }

        // A password nobody knows; the owner sets their own from the invite.
        const { data: created, error: authError } = await db.auth.admin.createUser({
            email: input.email,
            password: crypto.randomUUID() + crypto.randomUUID(),
            email_confirm: true,
            user_metadata: { account_type: 'business', needs_password_setup: true, signup_source: 'admin' },
        })
        if (authError || !created.user) throw Error(authError?.message ?? 'Could not create the login.')

        try {
            const account = await createStripeAccount()
            const customer = await createStripeCustomer(input.email)
            const { data: row, error } = await db.from('business_users').insert({
                business_name: input.name,
                user_id: created.user.id,
                email: input.email,
                stripe_acc_id: account.id,
                stripe_customer_id: customer.id,
                default_availability: '',
                url_name: urlName,
                is_onboarded: true,
                account_source: 'admin',
                consent_note: input.consentNote,
                // An address entered by the admin counts as the owner's location step.
                tours_completed: input.address.no_address ? {} : { welcome_location: true },
                account_settings: {
                    timezone: input.timezone,
                    app_reminders: { email_1: false, email_24: true },
                    notifications: { email: true, email_1: false, email_24: true },
                    business_address: input.address,
                },
            } as any).select('business_id').single()
            if (error || !row) throw Error(error?.message ?? 'Could not save the business.')

            const availability = await Availability.createDefault(db, row.business_id)
            await Service.createDefault(db, row.business_id, Array.isArray(availability) ? availability[0].id : availability.id)
            const policy = await BusinessPolicy.createDefault(db, row.business_id)
            await db.from('business_users').update({ booking_policies: policy.id }).eq('business_id', row.business_id)
            return row.business_id
        } catch (error: any) {
            // Don't leave a login behind with no business, or the email can't be used again.
            await db.auth.admin.deleteUser(created.user.id).catch(() => {})
            throw Error(error?.message ?? String(error))
        }

    }
    static async fetch(supabase: SupabaseClient<Database>, businessId: string) {
        try {
            const { data: row, error } = await supabase.from('business_users').select().eq('business_id', businessId).single()
            if (error) throw Error(error.message)
            return BusinessUser.fromRow(row)
        } catch (error: any) {
            throw Error(error.message)
        }
    }
    static async fetchByURLName(supabase: SupabaseClient<Database>, urlName: string) {
        try {
            const { data: row, error } = await supabase.from('business_users').select().eq('url_name', urlName).single()
            if (error) throw Error(error.message)
            return BusinessUser.fromRow(row)
        } catch (error: any) {
            throw Error(error.message)
        }
    }
    async getServices(supabase: SupabaseClient<Database, any>) {
        return await Service.fetch(supabase, this.id)
    }
    async getAvailabilities(supabase: SupabaseClient<Database, any>) {
        return await Availability.fetch(supabase, this.id)
    }
    async getClients(supabase: SupabaseClient<Database, any>) {
        return await Client.fetch(supabase, this.id)
    }
    async getBannedClients(supabase: SupabaseClient<Database, any>) {
        return await Client.fetchBannedClients(supabase, this.id)
    }
    async getAppointments(supabase: SupabaseClient<Database, any>) {
        return await Appointment.fetch(supabase, this.id)
    }
    async getConfirmedAppointments(supabase: SupabaseClient<Database, any>) {
        return await Appointment.fetchByStatus(supabase, this.id, 'CONFIRMED')
    }
    async getCancelledAppointments(supabase: SupabaseClient<Database, any>) {
        return await Appointment.fetchByStatus(supabase, this.id, 'CANCELLED')
    }
    async getPendingAppointments(supabase: SupabaseClient<Database, any>) {
        return await Appointment.fetchByStatus(supabase, this.id, 'PENDING')
    }
    async getProcessingAppointments(supabase: SupabaseClient<Database, any>) {
        return await Appointment.fetchByStatus(supabase, this.id, 'PROCESSING')
    }
    async getCompletedAppointments(supabase: SupabaseClient<Database, any>) {
        return await Appointment.fetchByStatus(supabase, this.id, 'COMPLETED')
    }
    async getNotifications(supabase: SupabaseClient<Database, any>) {
        return await Notification.fetch(supabase, this.id)
    }
    async getPolicy(supabase: SupabaseClient<Database, any>) {
        return await BusinessPolicy.fetch(supabase, this.id)
    }
}
