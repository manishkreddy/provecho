import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AppProvider } from '@/components/AppContext';
import { ScrollReveal } from '@/components/ScrollReveal';
import { SiteChrome } from '@/components/SiteChrome';

// Fonts are self-hosted (SIL OFL, see app/fonts) so builds never depend on Google Fonts.
const fraunces = localFont({
  src: './fonts/Fraunces-Variable.woff2',
  variable: '--font-fraunces',
  weight: '100 900',
  display: 'swap',
});

const jakarta = localFont({
  src: './fonts/PlusJakartaSans-Variable.woff2',
  variable: '--font-jakarta',
  weight: '200 800',
  display: 'swap',
});

// Public URL of the site, e.g. https://provecho.vercel.app or a custom domain.
// On Vercel, VERCEL_PROJECT_PRODUCTION_URL is set automatically as a fallback.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000');

const title = 'Provecho — Bringing Surplus Food to Every Table';
const description =
  'Connect surplus food with verified shelters, NGOs, and communities who need it. Quick, safe, and accessible food redistribution.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: '%s · Provecho' },
  description,
  applicationName: 'Provecho',
  manifest: '/manifest.json',
  // Lets iPhone and iPad users add Provecho to the home screen and open it full screen.
  // iOS ignores most of the web app manifest, so it needs these tags as well.
  appleWebApp: {
    capable: true,
    title: 'Provecho',
    statusBarStyle: 'default',
  },
  openGraph: {
    type: 'website',
    siteName: 'Provecho',
    title,
    description,
    url: '/',
    locale: 'en_IN',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'Provecho' }],
  },
  twitter: { card: 'summary', title, description, images: ['/icon-512.png'] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#176B45' },
    { media: '(prefers-color-scheme: dark)', color: '#0F1712' },
  ],
  width: 'device-width',
  initialScale: 1,
};

// Runs before first paint so a dark-mode visitor never sees a white flash.
// Keep the key in sync with THEME_KEY in components/AppContext.tsx.
const themeScript = `(function(){try{var t=localStorage.getItem('provecho:theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans min-h-screen flex flex-col">
        <AppProvider>
          {children}
          <ScrollReveal />
          <SiteChrome />
        </AppProvider>
      </body>
    </html>
  );
}
