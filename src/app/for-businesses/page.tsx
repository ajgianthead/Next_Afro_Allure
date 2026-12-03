import type { Metadata } from 'next'
import { fetchUser } from 'app/dashboard/(other)/actions';
import AfroAllureBusiness from './forBusinessesClient';

export const metadata: Metadata = {
    title: 'AfroAllure for Business | Booking Built for Black Beauty Professionals',
    description: 'Booking, deposits that confirm themselves, a fully branded website, smart pricing, reminders, payments, analytics, loyalty and referrals for Black beauty professionals. Start free.',
    alternates: { canonical: '/for-businesses' },
}

const Page = async () => {
    const user = await fetchUser()
    return (
        <div>
            <AfroAllureBusiness isLoggedIn={!!user} />
        </div>
    );
}

export default Page;
