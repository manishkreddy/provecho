import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AppProvider } from '@/components/AppContext';
import { ScrollReveal } from '@/components/ScrollReveal';
import { SiteChrome } from '@/components/SiteChrome';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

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

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: '%s · Provecho' },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  manifest: '/manifest.json',
  // Lets iPhone and iPad users add Provecho to the home screen and open it full screen.
  // iOS ignores most of the web app manifest, so it needs these tags as well.
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: 'default',
  },
  // Pages set their own title, description and canonical link with pageMeta() (lib/site.ts).
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    locale: 'en_IN',
    images: [OG_IMAGE],
  },
  twitter: { card: 'summary_large_image', title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, images: [OG_IMAGE.url] },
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
