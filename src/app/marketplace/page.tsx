import React from 'react';
import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo/metadata'
import { MarketplaceComponent } from './marketplaceComponent';

// Kept out of search results until the marketplace launches.
export const metadata: Metadata = pageMetadata({
    title: 'Marketplace',
    description: 'Find Black beauty professionals near you on AfroAllure.',
    path: '/marketplace',
    noindex: true,
});

const Page = () => {
    return (
        <div>
            <MarketplaceComponent />
        </div>
    );
}

export default Page;
