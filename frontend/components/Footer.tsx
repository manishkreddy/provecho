import React from 'react';
import Link from 'next/link';
import { Sprout } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-provecho-primaryDark text-emerald-50 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Sprout className="w-6 h-6 text-provecho-lime" aria-hidden="true" />
            <span>PROVECHO</span>
          </div>
          <p className="text-sm text-emerald-200 leading-relaxed">
            Bringing Surplus Food to Every Table. Connecting donors, verified shelters, and volunteers safely and transparently.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3">Platform</h3>
          <ul className="space-y-2 text-sm text-emerald-200">
            <li><Link href="/donate" className="hover:text-white underline-offset-4 hover:underline">Donate Food</Link></li>
            <li><Link href="/dashboard/receiver" className="hover:text-white underline-offset-4 hover:underline">Find Food</Link></li>
            <li><Link href="/dashboard/volunteer" className="hover:text-white underline-offset-4 hover:underline">Volunteer</Link></li>
            <li><Link href="/dashboard/admin" className="hover:text-white underline-offset-4 hover:underline">Admin Console</Link></li>
            <li><Link href="/database" className="hover:text-white underline-offset-4 hover:underline">Database & Storage</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3">Safety & Trust</h3>
          <ul className="space-y-2 text-sm text-emerald-200">
            <li><Link href="/#trust" className="hover:text-white underline-offset-4 hover:underline">Food Safety Guidelines</Link></li>
            <li><Link href="/#faq" className="hover:text-white underline-offset-4 hover:underline">Organization Verification</Link></li>
            <li><Link href="/#faq" className="hover:text-white underline-offset-4 hover:underline">Help & FAQ</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3">Legal & Contact</h3>
          <ul className="space-y-2 text-sm text-emerald-200">
            <li><span>support@provecho.org</span></li>
            <li><Link href="/#faq" className="hover:text-white underline-offset-4 hover:underline">Privacy Policy</Link></li>
            <li><Link href="/#faq" className="hover:text-white underline-offset-4 hover:underline">Terms of Service</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-emerald-800/60 py-5 text-center text-xs text-emerald-300">
        © {new Date().getFullYear()} Provecho. Built with accessibility and food safety first.
      </div>
    </footer>
  );
}
