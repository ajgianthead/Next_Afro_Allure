import { redirect } from 'next/navigation'

// Discounts became Deals.
export default function Page() {
    redirect('/dashboard/deals')
}
