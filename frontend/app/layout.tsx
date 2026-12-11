import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppContext';

export const metadata: Metadata = {
  title: 'Provecho — Bringing Surplus Food to Every Table',
  description:
    'Connect surplus food with verified shelters, NGOs, and communities who need it. Quick, safe, and accessible food redistribution.',
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans bg-provecho-bg text-provecho-text min-h-screen flex flex-col">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
