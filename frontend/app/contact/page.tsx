import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ContactForm } from '@/components/ContactForm';
import { pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta(
  '/contact',
  'Contact Provecho',
  'Questions about donating food, registering your NGO or shelter, volunteering or partnering with Provecho? Send the team a message.',
);

export default function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-3xl mx-auto px-[4%] pt-12 pb-10 space-y-8">
        <header className="space-y-3">
          <h1 className="text-[clamp(2.1rem,4vw,3rem)] text-provecho-text">Contact the Provecho team</h1>
          <p className="text-lg text-provecho-muted leading-relaxed">
            Ask about donating food, registering your organisation, volunteering or working with us, and we will reply by
            email. Many answers are already in the{' '}
            <Link href="/#faq" className="text-provecho-primary font-semibold underline underline-offset-4">
              common questions
            </Link>
            .
          </p>
        </header>
        <ContactForm />
        <p className="text-sm text-provecho-muted">
          To report a problem with a pickup or unsafe food, use &quot;Report a problem&quot; on that pickup so the
          right people see it straight away. We only use what you send here to answer you. See the{' '}
          <Link href="/privacy" className="underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>
      </main>
      <Footer />
    </div>
  );
}
