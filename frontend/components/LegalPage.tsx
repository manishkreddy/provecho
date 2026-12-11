import React from 'react';
import Link from 'next/link';
import { FileWarning } from 'lucide-react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { LEGAL, LEGAL_DRAFT, LEGAL_PAGES } from '@/lib/legal';

interface LegalPageProps {
  title: string;
  /** One or two sentences under the title, in plain words. */
  summary: React.ReactNode;
  /** Section anchors for the "On this page" list. */
  sections?: { id: string; title: string }[];
  children: React.ReactNode;
}

/** Shared layout for /privacy, /terms, /cookies and /refunds. */
export function LegalPage({ title, summary, sections, children }: LegalPageProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <article className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-16 space-y-8">
          <header className="space-y-3">
            <h1 className="text-[clamp(2.1rem,4vw,3rem)] text-provecho-text">{title}</h1>
            <p className="text-lg text-provecho-muted leading-relaxed">{summary}</p>
            <p className="text-sm text-provecho-muted">
              Effective date: <LegalValue value={LEGAL.effectiveDate} /> · Draft prepared {LEGAL.draftedOn}
            </p>
          </header>

          {LEGAL_DRAFT && (
            <aside
              aria-labelledby="legal-draft-title"
              className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-provecho-accent bg-provecho-accentTint px-5 py-4 text-provecho-accentText"
            >
              <FileWarning className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-1 text-sm leading-relaxed">
                <p id="legal-draft-title" className="font-bold">Draft template, not yet reviewed by a lawyer</p>
                <p>
                  This page describes how Provecho works today, but it is a starting template, not legal advice. Text in
                  [square brackets] still has to be filled in, and a qualified lawyer should review it before it is
                  relied on.
                </p>
              </div>
            </aside>
          )}

          {sections && sections.length > 0 && (
            <nav aria-labelledby="legal-toc" className="card p-5">
              <h2 id="legal-toc" className="text-base font-semibold text-provecho-text mb-2">
                On this page
              </h2>
              <ol className="list-decimal pl-5 space-y-1 text-sm">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="text-provecho-primary underline-offset-4 hover:underline">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          <div className="legal-prose">{children}</div>

          <nav aria-label="Other policies" className="border-t border-provecho-border pt-6">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {LEGAL_PAGES.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} className="font-semibold text-provecho-primary underline-offset-4 hover:underline">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
      </main>
      <Footer />
    </div>
  );
}

/** A placeholder value, highlighted so it is hard to miss before launch. */
export function Placeholder({ children }: { children: React.ReactNode }) {
  return <mark className="legal-placeholder">{children}</mark>;
}

/** Renders a LEGAL value, highlighting it while it is still a [PLACEHOLDER]. */
export function LegalValue({ value }: { value: string }) {
  return value.startsWith('[') ? <Placeholder>{value}</Placeholder> : <>{value}</>;
}
