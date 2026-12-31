'use client'

import { createClient } from "@/app/utils/supabase/client";
import { UserAuthContext } from "@/app/utils/types/user";
import { createContext, useContext, useEffect, useState } from "react";
import { Database, Json } from "../../../../lib/database.types";
import { PublicBusinessType } from "@/lib/businessUser/BusinessUser";
import type { BusyInterval } from "@/features/shared/appointments/busyIntervals";
import type { StyleSelection } from "@/features/services/pricing";
import { AvailabilityType } from "@/features/availability/server/models/Availability";
import { ServiceType } from "@/lib/service/Service";
import { BusinessPolicyType } from "@/lib/businessPolicy/BusinessPolicy";
import { BookingSessionData } from "../types";
import type { Deal } from "@/features/deals/deals";
import type { PublicPricing } from "@/features/deals/server/load";

export const BookingDataContext = createContext<any>(false);

type Props = {
    businessData: PublicBusinessType,
    availabilities: AvailabilityType[],
    children: any,
    appointments: BusyInterval[],
    services: ServiceType[],
    policy: BusinessPolicyType
    waitlistEnabled?: boolean
    smsEnabled?: boolean
    /** The business's service categories, in order. */
    categories?: { id: string; name: string }[]
    /** Deals anyone can get and the processing fee (src/features/deals). */
    pricing?: PublicPricing | null
}
export type BookingData = {
    business_id: string;
    business_name: string;
    /** Stripe is set up (cards can be saved for fees). */
    stripe_ready: boolean;
    /** Keys of the agreements the client ticked (src/features/agreements). */
    agreements: string[];
    /** A card saved without a deposit (Stripe SetupIntent id), when the policy has fees. */
    setupIntentId: string;
    /** The timezone the business's hours are written in. */
    business_timezone: string;
    /** Clients can join the cancellation waitlist. */
    waitlist_enabled?: boolean;
    /** Clients can opt in to appointment texts. */
    sms_enabled?: boolean;
    /** Service categories, in order (services are grouped under them). */
    service_categories?: { id: string; name: string }[];
    /** The business's plan (Growth extras on the booking page). */
    plan_type?: string;
    availabilities: AvailabilityType[];
    booking_policy: BusinessPolicyType
    /** Busy times only (start/end) — never full appointment records. */
    appointments?: BusyInterval[];
    services: ServiceType[];
    stripe_id: string;
    selectedService: string;
    selectedAddons: string[];
    /** Size / length / hair for services with style options. */
    styleSelection: StyleSelection | null;
    /** Client confirmed the service's prep instructions. */
    acknowledged: boolean;
    /** A reward code the client checked on the contact step ('' = none). Re-checked on the server. */
    rewardCode: string;
    /** The deal behind a promo code the client checked (null = none). */
    codeDeal?: Deal | null;
    /** Deals anyone can get and the processing fee; null before the deals migration. */
    pricing?: PublicPricing | null;
    /** Service whose details sheet should open by itself (picked on the website and needs size/length or add-ons). */
    focusServiceId: string;
    selectedDateTime: {
        start?: string,
        end?: string
    },
    clientInfo: {
        firstName: string;
        lastName: string;
        email: string;
        phoneNumber: string;
        /** Agreed to appointment texts (only used by businesses with the SMS add-on). */
        smsConsent: boolean;
    }
    options: {
        clientSecret: any,
        onComplete?: any
    }
    bookingSession: BookingSessionData | null
}

export function BookingWrapper({ children, businessData, availabilities, appointments, services, policy, waitlistEnabled, smsEnabled, categories, pricing }: Props) {
    let [data, setData] = useState<BookingData>({
        business_id: businessData.id,
        business_name: businessData.name,
        stripe_ready: !!businessData.stripeReady,
        agreements: [],
        setupIntentId: '',
        business_timezone: businessData.timezone,
        waitlist_enabled: !!waitlistEnabled,
        sms_enabled: !!smsEnabled,
        service_categories: categories ?? [],
        plan_type: businessData.planType,
        availabilities: availabilities,
        appointments: appointments,
        services: services,
        booking_policy: policy,
        stripe_id: businessData.stripeAccountId,
        options: {
            clientSecret: ""
        },
        selectedAddons: [],
        clientInfo: {
            firstName: "",
            lastName: "",
            email: "",
            phoneNumber: "",
            smsConsent: false
        },
        selectedService: "",
        styleSelection: null,
        acknowledged: false,
        rewardCode: '',
        codeDeal: null,
        pricing: pricing ?? null,
        focusServiceId: '',
        selectedDateTime: {},
        bookingSession: null
    });
    return (
        <BookingDataContext.Provider value={{ data, setData }}>
            {children}
        </BookingDataContext.Provider>
    )
}


