import '@mantine/core/styles.css';

import type { Metadata } from 'next'
import { Inter, Fraunces } from "next/font/google";
import RootLayout from "./layoutcomp";
import { Analytics } from "@vercel/analytics/next"

import { ColorSchemeScript, MantineProvider, mantineHtmlProps } from '@mantine/core';
import { SITE_URL } from '@/lib/siteUrl'
import { DEFAULT_DESCRIPTION, DEFAULT_OG_IMAGE, SITE_NAME } from '@/lib/seo/metadata'

const inter = Inter({ subsets: ["latin"] });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", weight: ["400", "500", "600", "700"] });

const DEFAULT_TITLE = 'AfroAllure | Find and Book Black Beauty Professionals'

export const metadata: Metadata = {
  // Resolves canonical and social-preview URLs. Set per environment in Vercel.
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: `%s | ${SITE_NAME}` },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_US', title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: 'summary_large_image', title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
  icons: {
    icon: '/unnamed.ico',
  },
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript />
      </head>
      {/* A full-height column: the content grows so the footer sits at the
          bottom of the screen even when a page is short. */}
      <body className={`${inter.className} ${fraunces.variable} flex min-h-svh flex-col`}>
        <MantineProvider>
          <Analytics />
          <RootLayout>{children}</RootLayout>
        </MantineProvider>
      </body>
    </html>
  )
}
