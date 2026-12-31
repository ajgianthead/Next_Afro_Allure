import type { JSX } from "react";
import { Resend } from "resend";
import AppointmentConfirmed from "../../../emails/appointment-confirmed";
import NewAppointment from "../../../emails/new-appointment";
import AppointmentRescheduled from "../../../emails/appointment-rescheduled";
import RescheduledAppointment from "../../../emails/rescheduled-appointment";
import AppointmentCancelled from "../../../emails/appointment-cancelled";
import CancelledAppointment from "../../../emails/cancelled-appointment";
import ConfirmAppointmentTemplate from "../../../emails/confirm-appointment";
import EOAReceiptEmail from "../../../emails/eoa-receipt";
import RefundIssuedEmail from "../../../emails/refund-issued";
import { getBusinessTimezone } from "@/lib/businessTimezone";
import { toZonedISO } from "@/lib/timezone";
import { getAppointmentEmailDetails } from "./emailDetails";
import { createAdminClient } from "@/app/utils/supabase/admin";
import { businessEmail } from "@/lib/email/brand";
import { emailIntroFor, messageValues } from "@/features/messages/load";
import type { MessageType } from "@/features/messages/messages";

/** An email to the business's client, in the business's look (sender unchanged: AfroAllure no-reply). */
const forClient = (businessId: string, element: JSX.Element) => businessEmail(createAdminClient() as any, businessId, element);

const FROM_NOTIFICATION = 'notifications <noreply@reminder.afroallure.co>';
const FROM_BOOKING_ALERT = 'Booking Alert <noreply@reminder.afroallure.co>';
const SOCIALS = { instagram: 'https://instagram.com/afroallure_' };

export interface AppointmentEmailData {
    clientMetadata: {
        firstName: string;
        lastName: string;
        email: string;
    };
    businessData: {
        id: string;
        name: string;
        email: string;
        address: string;
    };
    appointmentData: {
        id: string;
        start: string;
        end: string;
    };
    serviceName: string;
    notifyBusiness: boolean;
}

export function formatBusinessAddress(addr?: {
    no_address?: boolean;
    line_1?: string;
    line_2?: string;
    city?: string;
    state?: string;
    zip_code?: string;
} | null): string {
    if (!addr || addr.no_address) return 'No business address';
    // Skip empty parts (an unused line 2 used to render as ", ,").
    const street = [addr.line_1, addr.line_2].filter(p => p && p.trim()).join(', ');
    const region = [addr.state, addr.zip_code].filter(p => p && p.trim()).join(' ');
    const full = [street, addr.city, region].filter(p => p && p.trim()).join(', ');
    return full || 'No business address';
}

const resend = new Resend(process.env.RESEND_API_KEY);

async function trySend(opts: Parameters<typeof resend.emails.send>[0]): Promise<void> {
    for (let attempt = 0; attempt < 2; attempt++) {
        const { error } = await resend.emails.send(opts);
        if (!error) return;
        if (attempt === 1) throw new Error(error.message);
    }
}

async function buildEmailProps(data: AppointmentEmailData, messageType?: MessageType) {
    // Times are stored in UTC; show them in the business's timezone.
    const [tz, details] = await Promise.all([
        getBusinessTimezone(data.businessData.id),
        getAppointmentEmailDetails(data.appointmentData.id, data.serviceName),
    ]);
    return {
        socials: SOCIALS,
        clientData: { firstName: data.clientMetadata.firstName, lastName: data.clientMetadata.lastName },
        businessData: { id: data.businessData.id, name: data.businessData.name, businessAddress: data.businessData.address },
        appointmentData: {
            id: data.appointmentData.id,
            start: toZonedISO(data.appointmentData.start, tz),
            end: toZonedISO(data.appointmentData.end, tz),
        },
        // e.g. "Knotless braids — Small · Waist", plus the client's prep checklist.
        serviceName: details.serviceName,
        prep: details.prep,
        policy: details.policy,
        agreements: details.agreements,
        agreementsAt: details.agreementsAt,
        // The business's own opening for this message (Growth), tags filled in.
        intro: messageType
            ? await emailIntroFor(createAdminClient() as any, data.businessData.id, messageType, messageValues({
                clientFirstName: data.clientMetadata.firstName, service: details.serviceName, start: data.appointmentData.start, timezone: tz, businessName: data.businessData.name,
            }))
            : undefined,
    };
}

export class AppointmentEmails {
    static async sendConfirmed(data: AppointmentEmailData): Promise<void> {
        const props = await buildEmailProps(data, 'confirmation');
        await trySend({ from: FROM_NOTIFICATION, to: data.clientMetadata.email, subject: 'Appointment Confirmed', ...(await forClient(data.businessData.id, AppointmentConfirmed(props))) });
        if (data.notifyBusiness) {
            await trySend({ from: FROM_BOOKING_ALERT, to: data.businessData.email, subject: 'Booking Alert', react: NewAppointment(props) });
        }
    }

    static async sendRescheduled(data: AppointmentEmailData): Promise<void> {
        const props = await buildEmailProps(data, 'reschedule');
        await trySend({ from: FROM_NOTIFICATION, to: data.clientMetadata.email, subject: 'Appointment Rescheduled', ...(await forClient(data.businessData.id, AppointmentRescheduled(props))) });
        if (data.notifyBusiness) {
            await trySend({ from: FROM_BOOKING_ALERT, to: data.businessData.email, subject: 'Booking Alert', react: RescheduledAppointment(props) });
        }
    }

    static async sendCancelled(data: AppointmentEmailData): Promise<void> {
        const props = await buildEmailProps(data, 'cancellation');
        await trySend({ from: FROM_NOTIFICATION, to: data.clientMetadata.email, subject: 'Appointment Cancelled', ...(await forClient(data.businessData.id, AppointmentCancelled(props))) });
        if (data.notifyBusiness) {
            await trySend({ from: FROM_BOOKING_ALERT, to: data.businessData.email, subject: 'Booking Alert', react: CancelledAppointment(props) });
        }
    }

    static async sendEOAReceipt(data: AppointmentEmailData & { amountPaid: number; tipCents?: number; processingFeeCents?: number; discountCents?: number; discountLabel?: string }): Promise<void> {
        const props = {
            ...(await buildEmailProps(data)), amountPaid: data.amountPaid, tipCents: data.tipCents ?? 0,
            processingFeeCents: data.processingFeeCents ?? 0, discountCents: data.discountCents ?? 0, discountLabel: data.discountLabel,
        };
        await trySend({
            from: FROM_NOTIFICATION,
            to: data.clientMetadata.email,
            subject: 'Payment Received — Appointment Receipt',
            ...(await forClient(data.businessData.id, EOAReceiptEmail(props))),
        });
    }

    static async sendRefundIssued(data: AppointmentEmailData & {
        amountRefunded: number; pending: boolean; cancelled: boolean
        /** Refunded as credit toward a new booking instead of cash. */
        credit?: { code: string; cents: number; expiresAt: string | null } | null
        /** Late cancellation fee charged to the saved card. */
        lateFeeCents?: number
        /** What the policy said, in a sentence. */
        explanation?: string | null
    }): Promise<void> {
        const props = {
            ...(await buildEmailProps(data)), amountRefunded: data.amountRefunded, pending: data.pending, cancelled: data.cancelled,
            credit: data.credit ?? null, lateFeeCents: data.lateFeeCents ?? 0, explanation: data.explanation ?? null,
        };
        const subject = data.credit ? `Your credit with ${data.businessData.name}`
            : data.amountRefunded > 0 ? `Refund from ${data.businessData.name}`
                : `Your cancellation with ${data.businessData.name}`;
        await trySend({
            from: FROM_NOTIFICATION,
            to: data.clientMetadata.email,
            subject,
            ...(await forClient(data.businessData.id, RefundIssuedEmail(props))),
        });
    }

    static async sendPendingConfirmation(data: AppointmentEmailData): Promise<void> {
        await trySend({
            from: 'confirm-appointment <noreply@reminder.afroallure.co>',
            to: data.clientMetadata.email,
            subject: 'Confirm Appointment',
            ...(await forClient(data.businessData.id, ConfirmAppointmentTemplate(await buildEmailProps(data)))),
        });
    }

    /** Legacy raw send — prefer the typed methods above for appointment emails. */
    static async send(resendClient: Resend, template: JSX.Element, subject: string, email: string, brandBusinessId?: string): Promise<string | undefined> {
        // brandBusinessId: an email to that business's client, in its look.
        const body = brandBusinessId ? await forClient(brandBusinessId, template) : { react: template };
        const { data, error } = await resendClient.emails.send({
            from: FROM_NOTIFICATION,
            to: email,
            subject,
            ...body,
        });
        if (error) throw new Error(error.message);
        return data?.id;
    }
}

/** @deprecated Use AppointmentEmails */
export const Email = AppointmentEmails;
