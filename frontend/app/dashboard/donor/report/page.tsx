'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Loader2, Printer } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { apiRequest } from '@/services/api';
import { donorCategoryLabel, donorSubtypeLabel } from '@/lib/donors';
import { RoleGate } from '@/components/RoleGate';

const MONTH_FMT = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function periodLabel(period: string) {
  return period.length === 4 ? `the year ${period}` : MONTH_FMT.format(new Date(`${period}-01T00:00:00Z`));
}

/** Monthly and yearly contribution reports, printable as a certificate (Print, then Save as PDF). */
export default function DonorReportPage() {
  return (
    <RoleGate roles={['donor']}>
      <DonorReportPageInner />
    </RoleGate>
  );
}

function DonorReportPageInner() {
  const options = useMemo(() => {
    const now = new Date();
    const out: { value: string; label: string }[] = [];
    for (let y = now.getFullYear(); y >= 2026; y--) out.push({ value: String(y), label: `Year ${y}` });
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      if (d.getFullYear() < 2026) break;
      const v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      out.push({ value: v, label: MONTH_FMT.format(new Date(`${v}-01T00:00:00Z`)) });
    }
    return out;
  }, []);
  const [period, setPeriod] = useState(options[0].value);
  const [report, setReport] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiRequest<any>(`/donors/me/report?period=${period}`)
      .then(setReport)
      .catch((e) => {
        setReport(null);
        setError(e?.message || 'Could not load the report. Are you signed in as a donor?');
      })
      .finally(() => setLoading(false));
  }, [period]);

  const t = report?.totals;
  const hasDonations = t && t.donations > 0;

  return (
    <div className="min-h-screen flex flex-col">
      <div className="print:hidden">
        <Navbar />
      </div>
      <main id="main-content" className="flex-1 w-full max-w-4xl mx-auto px-[4%] py-10 space-y-6 print:p-0">
        <div className="print:hidden space-y-4">
          <Link href="/dashboard/donor" className="text-sm font-semibold text-provecho-primary hover:underline inline-flex items-center min-h-[44px]">
            ← Donor dashboard
          </Link>
          <h1 className="text-[clamp(2rem,4vw,2.8rem)] text-provecho-text">Reports &amp; certificates</h1>
          <p className="text-provecho-muted">
            Your contribution for a month or a year, from Provecho&apos;s records of food that receivers collected. Use Print to
            save it as a PDF certificate.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1">
              <span className="block text-sm font-semibold">Period</span>
              <select className="field" value={period} onChange={(e) => setPeriod(e.target.value)}>
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn-primary" disabled={!hasDonations} onClick={() => window.print()}>
              <Printer className="w-5 h-5" aria-hidden="true" /> Print or save as PDF
            </button>
          </div>
          {error && <FormAlert tone="error">{error}</FormAlert>}
          {report && !hasDonations && (
            <FormAlert tone="info">No donations reached a receiver in {periodLabel(period)}, so there is no certificate for it.</FormAlert>
          )}
        </div>

        {loading && (
          <div className="flex justify-center py-16 print:hidden">
            <Loader2 className="w-8 h-8 animate-spin text-provecho-primary" aria-label="Loading report" />
          </div>
        )}

        {report && hasDonations && !loading && (
          <article className="card p-8 sm:p-12 space-y-8 border-2 border-provecho-primary/40 print:shadow-none print:border-provecho-primary">
            <header className="text-center space-y-2">
              <p className="text-sm font-bold tracking-[0.2em] uppercase text-provecho-primary">Provecho</p>
              <h2 className="text-[clamp(1.8rem,4vw,2.6rem)]">Certificate of Food Donation</h2>
              <p className="text-provecho-muted">This is to recognise that</p>
              <p className="text-3xl font-bold flex items-center justify-center gap-2">
                {report.donor.display_name}
                {report.donor.is_verified && <BadgeCheck className="w-7 h-7 text-provecho-primary" aria-label="Verified donor" role="img" />}
              </p>
              <p className="text-provecho-muted">
                {donorSubtypeLabel(report.donor.donor_category, report.donor.donor_subtype) ?? donorCategoryLabel(report.donor.donor_category)}
                {report.donor.city ? `, ${report.donor.city}` : ''}
              </p>
              <p>shared surplus food with people in need through Provecho during {periodLabel(report.period)}.</p>
            </header>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <Figure label="Donations collected" value={t.donations} />
              <Figure label="Meals shared" value={Math.round(t.meals).toLocaleString('en-IN')} />
              {t.kg > 0 && <Figure label="Kilograms of food" value={Math.round(t.kg).toLocaleString('en-IN')} />}
              <Figure label="Receiving organisations" value={t.receivers_helped} />
              {report.rating.count > 0 && (
                <Figure label={`Average rating (${report.rating.count} review${report.rating.count === 1 ? '' : 's'})`} value={`${Number(report.rating.average).toFixed(1)} / 5`} />
              )}
            </dl>

            {report.by_category.length > 0 && (
              <div>
                <h3 className="font-bold mb-2">Food shared</h3>
                <ul className="flex flex-wrap gap-2 text-sm">
                  {report.by_category.map((c: any) => (
                    <li key={c.category} className="rounded-full bg-provecho-tint px-3 py-1">
                      {c.category}: {c.donations}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <footer className="text-xs text-provecho-muted space-y-1 border-t border-provecho-border pt-4">
              <p>
                Reference <strong>{report.reference}</strong> • Generated {new Date(report.generated_at).toLocaleDateString('en-IN')}
              </p>
              <p>
                Figures count only food that a receiver confirmed collecting on Provecho. &quot;Meals&quot; are portions as listed by the
                donor. {report.donor.is_verified ? 'The donor’s organisation was verified by the Provecho team.' : 'The donor’s identity has not been verified by the Provecho team.'}
              </p>
            </footer>
          </article>
        )}
      </main>
      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-provecho-tint p-4 flex flex-col-reverse">
      <dt className="text-xs text-provecho-muted font-medium">{label}</dt>
      <dd className="text-2xl font-extrabold">{value}</dd>
    </div>
  );
}
