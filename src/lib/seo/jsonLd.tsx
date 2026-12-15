import { absoluteUrl } from '@/lib/siteUrl'
import { GROWTH_MONTHLY_CENTS, GROWTH_YEARLY_CENTS, STARTER_LIMITS, TRIAL_DAYS } from '@/features/billing/plans'
import { FREE_FEE_LABEL, STRIPE_PROCESSING_LABEL } from '@/lib/fees'
import { SITE_NAME } from './metadata'

type Thing = Record<string, unknown>

/**
 * Renders schema.org data as a JSON-LD script. "<" is escaped so text from
 * the page (an FAQ answer, a business bio) can never close the script tag.
 */
export function JsonLd({ data }: { data: Thing | Thing[] }) {
    const json = JSON.stringify(Array.isArray(data) ? data.map(withContext) : withContext(data)).replace(/</g, '\\u003c')
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}

const withContext = (d: Thing): Thing => ({ '@context': 'https://schema.org', ...d })

export function organizationLd(): Thing {
    return {
        '@type': 'Organization',
        '@id': absoluteUrl('/#organization'),
        name: SITE_NAME,
        url: absoluteUrl('/'),
        logo: absoluteUrl('/images/logo_transparent_background.png'),
        sameAs: ['https://instagram.com/afroallure_'],
    }
}

const usd = (cents: number) => (cents / 100).toFixed(2)

/** The booking software and its two plans, with their real limits and fees. */
export function softwareApplicationLd(): Thing {
    return {
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: absoluteUrl('/for-businesses'),
        publisher: { '@id': absoluteUrl('/#organization') },
        description: 'Online booking, deposits, reminders, payments and a branded booking site for Black beauty professionals.',
        offers: [
            {
                '@type': 'Offer',
                name: 'Starter',
                price: '0',
                priceCurrency: 'USD',
                url: absoluteUrl('/pricing'),
                description: `Free. ${STARTER_LIMITS.bookingsPerMonth} bookings a month and ${STARTER_LIMITS.availabilitySchedules} availability schedule. ${FREE_FEE_LABEL} per online booking payment.`,
            },
            {
                '@type': 'Offer',
                name: 'Growth (monthly)',
                price: usd(GROWTH_MONTHLY_CENTS),
                priceCurrency: 'USD',
                url: absoluteUrl('/pricing'),
                priceSpecification: { '@type': 'UnitPriceSpecification', price: usd(GROWTH_MONTHLY_CENTS), priceCurrency: 'USD', billingDuration: 'P1M', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' } },
                description: `Unlimited bookings. ${TRIAL_DAYS}-day free trial. Standard card processing only (${STRIPE_PROCESSING_LABEL}), no platform fee.`,
            },
            {
                '@type': 'Offer',
                name: 'Growth (yearly)',
                price: usd(GROWTH_YEARLY_CENTS),
                priceCurrency: 'USD',
                url: absoluteUrl('/pricing'),
                priceSpecification: { '@type': 'UnitPriceSpecification', price: usd(GROWTH_YEARLY_CENTS), priceCurrency: 'USD', billingDuration: 'P1Y', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'ANN' } },
                description: `Unlimited bookings. ${TRIAL_DAYS}-day free trial. Standard card processing only (${STRIPE_PROCESSING_LABEL}), no platform fee.`,
            },
        ],
    }
}

/** Only for real FAQ content that is visible on the page. */
export function faqPageLd(faq: [question: string, answer: string][]): Thing {
    return {
        '@type': 'FAQPage',
        mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    }
}

/** Breadcrumbs as [name, path] pairs, from the home page down to the current page. */
export function breadcrumbLd(trail: [name: string, path: string][]): Thing {
    return {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absoluteUrl(path) })),
    }
}
