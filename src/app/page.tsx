import type { Metadata } from 'next'
import AfroAllureLanding from './landingPage';
import { getWaitlistCount } from '@/app/waitlist/actions';
import { pageMetadata } from '@/lib/seo/metadata'
import { JsonLd, organizationLd, softwareApplicationLd } from '@/lib/seo/jsonLd'

export const metadata: Metadata = pageMetadata({
  title: 'AfroAllure | Find and Book Black Beauty Professionals',
  absoluteTitle: true,
  description: 'Find and book Black beauty professionals: stylists, braiders, loc stylists and lash techs. Stylists join AfroAllure free and get discovered.',
  path: '/',
})

const Page = async () => {
  const waitlistCount = await getWaitlistCount()
  return (
    <div>
      <JsonLd data={[organizationLd(), softwareApplicationLd()]} />
      <AfroAllureLanding waitlistCount={waitlistCount} />
    </div>
  );
}

export default Page;
