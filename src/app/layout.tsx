import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import { site } from '@/lib/core/site';
import { SiteAnalytics } from './site-analytics';
import './globals.css';
import './station.css';

// One family for the whole product; its width axis does the work of a second face.
const archivo = Archivo({
  variable: '--font-archivo',
  subsets: ['latin'],
  axes: ['wdth'],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.seoTitle}`,
    template: `%s — ${site.name}`,
  },
  description: site.seoDescription,
  applicationName: site.name,
  keywords: [...site.keywords],
  category: 'productivity',
  creator: site.name,
  publisher: site.name,
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: 'website',
    siteName: site.name,
    locale: 'en_GB',
    url: '/',
    title: `${site.name} — ${site.seoTitle}`,
    description: site.seoDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${site.name} — ${site.seoTitle}`,
    description: site.seoDescription,
  },
  appleWebApp: { title: site.name, capable: true, statusBarStyle: 'black' },
};

export const viewport: Viewport = {
  themeColor: '#0a0b0c',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`}>
      <body className="station flex min-h-full flex-col">
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
