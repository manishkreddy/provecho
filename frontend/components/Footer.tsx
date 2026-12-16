'use client';

import React from 'react';
import Link from 'next/link';
import { BrandMark } from './BrandMark';
import { CopyButton } from './CopyButton';
import { LastUpdated } from './LastUpdated';
import { InstallAppButton } from './InstallAppButton';
import { useApp } from './AppContext';
import { openPrivacyChoices } from '@/lib/consent';
import { tr } from '@/services/i18n-labels';

export function Footer() {
  const { t, lang } = useApp();
  const T = (s: string) => tr(lang, s);
  return (
    <footer className="bg-provecho-primaryDark text-white mt-20 rounded-t-[40px]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <BrandMark size={30} />
            <span className="font-display text-xl">Provecho</span>
          </div>
          <p className="text-sm text-[#CFE3D6] leading-relaxed">
            {T('Bringing Surplus Food to Every Table. Connecting donors, verified shelters, and volunteers safely and transparently.')}
          </p>
          <InstallAppButton tone="dark" className="pt-2" />
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3">{T('Platform')}</h3>
          <ul className="space-y-2 text-sm text-[#CFE3D6]">
            <li><Link href="/donate" className="hover:text-white underline-offset-4 hover:underline">{T('Donate Food')}</Link></li>
            <li><Link href="/find-food" className="hover:text-white underline-offset-4 hover:underline">{T('Find Food')}</Link></li>
            <li><Link href="/dashboard/volunteer" className="hover:text-white underline-offset-4 hover:underline">{T('Volunteer')}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3">{T('Safety & Trust')}</h3>
          <ul className="space-y-2 text-sm text-[#CFE3D6]">
            <li><Link href="/how-it-works" className="hover:text-white underline-offset-4 hover:underline">{T('Food Safety Guidelines')}</Link></li>
            <li><a href="/#faq-verification" className="hover:text-white underline-offset-4 hover:underline">{T('Organization Verification')}</a></li>
            <li><a href="/#faq" className="hover:text-white underline-offset-4 hover:underline">{T('Help & FAQ')}</a></li>
            <li><Link href="/delivery-fund" className="hover:text-white underline-offset-4 hover:underline">{T('Costs & Delivery Fund')}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3">{T('Legal & Contact')}</h3>
          <ul className="space-y-2 text-sm text-[#CFE3D6]">
            <li className="flex items-center gap-2">
              <a href="mailto:support@provecho.org" className="hover:text-white underline-offset-4 hover:underline">support@provecho.org</a>
              <CopyButton text="support@provecho.org" label={`${t.copy}: support@provecho.org`} compact className="copy-btn-on-dark" />
            </li>
            <li><Link href="/contact" className="hover:text-white underline-offset-4 hover:underline">{T('Contact us')}</Link></li>
            <li><Link href="/privacy" className="hover:text-white underline-offset-4 hover:underline">{T('Privacy Policy')}</Link></li>
            <li><Link href="/dashboard/account" className="hover:text-white underline-offset-4 hover:underline">{T('Your account & data')}</Link></li>
            <li><Link href="/terms" className="hover:text-white underline-offset-4 hover:underline">{T('Terms of Use')}</Link></li>
            <li><Link href="/cookies" className="hover:text-white underline-offset-4 hover:underline">{T('Cookie & Storage Policy')}</Link></li>
            <li><Link href="/refunds" className="hover:text-white underline-offset-4 hover:underline">{T('Payments & Refunds')}</Link></li>
            <li>
              <button type="button" onClick={openPrivacyChoices} className="hover:text-white underline-offset-4 hover:underline text-left">
                {t.privacyChoices}
              </button>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15 py-5 px-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-[#CFE3D6]">
        <span>© {new Date().getFullYear()} Provecho. {T('Built with accessibility and food safety first.')}</span>
        <LastUpdated />
      </div>
    </footer>
  );
}
