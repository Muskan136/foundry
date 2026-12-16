import './globals.css';
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from 'next/font/google';

const display = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-display' });
const body = Inter({ subsets: ['latin'], variable: '--font-body' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

const SITE = 'https://foundry-dun-seven.vercel.app';
const TITLE = 'Foundry: AI Startup Idea Validator with Five AI Agents';
const DESC = 'Validate your startup idea in about a minute. Five AI agents research the market, simulate 2,000 financial futures, brand it, build a clickable prototype and cross-examine it like an investor. Free.';

export const metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: '%s | Foundry' },
  description: DESC,
  keywords: ['startup idea validator', 'AI agents', 'multi-agent AI', 'business idea validation', 'Monte Carlo simulation', 'startup financial model', 'pitch deck generator', 'AI startup tool'],
  alternates: { canonical: '/' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large' } },
  openGraph: { type: 'website', url: SITE, siteName: 'Foundry', title: TITLE, description: DESC },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
  authors: [{ name: 'Muskan', url: 'https://github.com/Muskan136' }],
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0A0E15' };

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Foundry',
  url: SITE,
  description: DESC,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  author: { '@type': 'Person', name: 'Muskan', url: 'https://github.com/Muskan136' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
