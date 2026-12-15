import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';
import Link from 'next/link';
import { LegalPage } from '@/components/LegalPage';
import { PrivacyChoicesButton } from '@/components/PrivacyChoicesButton';

export const metadata: Metadata = pageMeta(
  '/cookies',
  'Cookie & Storage Policy',
  'Provecho sets no cookies of its own. This page lists what the site keeps in your browser and why.',
);

const ROWS: { key: string; what: string; why: string; when: string }[] = [
  {
    key: 'sb-…-auth-token and other sb-… items',
    what: 'Your sign-in session (set by Supabase, our sign-in provider)',
    why: 'Keeps you signed in between pages and visits',
    when: 'Only after you sign in. Removed when you sign out.',
  },
  {
    key: 'provecho:consent',
    what: 'Your choice in the privacy banner',
    why: 'So the banner does not ask again on every page',
    when: 'After you choose',
  },
  {
    key: 'provecho:prefs',
    what: 'Language and text size',
    why: 'Shows the site the way you set it',
    when: 'After you change either',
  },
  {
    key: 'provecho:theme',
    what: 'Light or dark theme',
    why: 'Shows the site the way you set it',
    when: 'After you switch theme',
  },
  {
    key: 'provecho:donate-draft',
    what: 'A food listing you have started but not published',
    why: 'So you do not lose it if you leave the page',
    when: 'While you fill in Donate Food. Removed when you publish.',
  },
  {
    key: 'provecho:find-food',
    what: 'Your Find Food filters and sort order (not your location or searches)',
    why: 'So Find Food opens with the filters you used last time',
    when: 'After you change a filter. Cleared by “Reset all”.',
  },
  {
    key: 'provecho:utm',
    what: 'Campaign tags (utm_source, utm_medium, utm_campaign, utm_term, utm_content) from the link that brought you here, the page you landed on, and when',
    why: 'Tells us which outreach works',
    when: 'Only if you choose “Allow campaign info”. Removed if you choose “Essential only”.',
  },
];

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie & Storage Policy"
      summary="Provecho sets no cookies of its own and uses no advertising or third-party tracking. It keeps a few small items in your browser's local storage so the site works the way you set it. Only one of them is optional."
      sections={[
        { id: 'stored', title: 'What we keep in your browser' },
        { id: 'choice', title: 'Your choice' },
        { id: 'third-party', title: 'Content from other sites' },
        { id: 'clear', title: 'How to clear it' },
      ]}
    >
      <h2 id="stored">1. What we keep in your browser</h2>
      <p>
        These items stay on your device. Provecho&rsquo;s servers do not read them, except the sign-in session, which
        your browser sends to prove who you are when you use your dashboard.
      </p>
      <div className="legal-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">What it holds</th>
              <th scope="col">Why</th>
              <th scope="col">When it is set</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.key}>
                <td>
                  <code>{r.key}</code>
                </td>
                <td>{r.what}</td>
                <td>{r.why}</td>
                <td>{r.when}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="choice">2. Your choice</h2>
      <p>
        Everything above except campaign tags is needed for the site to work, so it does not need your permission.
        Campaign tags are optional and are kept only if you choose &ldquo;Allow campaign info&rdquo;. You can change your
        mind at any time:
      </p>
      <PrivacyChoicesButton />

      <h2 id="third-party">3. Content from other sites</h2>
      <p>
        Maps come from OpenStreetMap, and sample photos come from Unsplash. When your browser loads them, those
        services receive your IP address and browser details, as any website you visit would. We do not add any
        tracking to these requests. Address search on Donate Food sends the text you type to OpenStreetMap&rsquo;s
        Nominatim service. See the <Link href="/privacy#processors">Privacy Policy</Link> for details.
      </p>
      <p>The site has no embedded videos, social media buttons, chat widgets or advertising.</p>

      <h2 id="clear">4. How to clear it</h2>
      <p>
        Signing out removes your session. To remove everything, clear this site&rsquo;s data in your browser settings
        (often under &ldquo;Site settings&rdquo; or &ldquo;Cookies and site data&rdquo;). The site will then use its
        defaults and show the privacy banner again.
      </p>
    </LegalPage>
  );
}
