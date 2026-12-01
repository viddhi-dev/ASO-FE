import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { OPEN_GRAPH_BASE, SITE_NAME, SITE_URL } from '@/lib/site';
import { inter, jetBrainsMono } from './fonts';
import { Providers } from './providers';
import './globals.css';

const DEFAULT_TITLE = 'Free ASO Tools for App Store & Google Play';
const DEFAULT_DESCRIPTION =
  'ASO Toolkit: free tools to check keyword density in your app metadata and extract the text from your app screenshots. No login required.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${DEFAULT_TITLE} | ${SITE_NAME}`, template: `%s | ${SITE_NAME}` },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { ...OPEN_GRAPH_BASE, title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, url: '/' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetBrainsMono.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only rounded-[10px] bg-fg px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          Skip to content
        </a>
        <Providers>
          <SiteHeader />
          <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 border-x border-stroke-subtle bg-page">
            {children}
          </main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
