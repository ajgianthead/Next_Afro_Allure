import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo/metadata'
import { fetchUser } from 'app/dashboard/(other)/actions';
import AfroAllureBusiness from './forBusinessesClient';

export const metadata: Metadata = pageMetadata({
    title: 'Booking Software for Black Beauty Pros',
    description: 'Online booking, deposits, reminders and your own booking site for Black stylists, braiders and lash techs. Start free on Starter.',
    path: '/for-businesses',
})

const Page = async () => {
    const user = await fetchUser()
    return (
        <div>
            <AfroAllureBusiness isLoggedIn={!!user} />
        </div>
    );
}

export default Page;
