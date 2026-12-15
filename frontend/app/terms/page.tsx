import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';
import Link from 'next/link';
import { LegalPage, LegalValue } from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';

export const metadata: Metadata = pageMeta(
  '/terms',
  'Terms of Use',
  'The rules for donating, requesting and delivering food through Provecho.',
);

const SECTIONS = [
  { id: 'about', title: 'About these terms' },
  { id: 'service', title: 'What Provecho is, and is not' },
  { id: 'eligibility', title: 'Who can use Provecho' },
  { id: 'account', title: 'Your account' },
  { id: 'donors', title: 'If you donate food' },
  { id: 'receivers', title: 'If you receive food' },
  { id: 'volunteers', title: 'If you volunteer' },
  { id: 'conduct', title: 'What is not allowed' },
  { id: 'content', title: 'Your content' },
  { id: 'demo', title: 'Sample (demo) content' },
  { id: 'free', title: 'Free service' },
  { id: 'liability', title: 'Disclaimers and liability' },
  { id: 'ending', title: 'Suspension and closing your account' },
  { id: 'law', title: 'Governing law' },
  { id: 'changes', title: 'Changes and contact' },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      summary="These terms are the agreement between you and Provecho when you use the site to donate, request or deliver surplus food. Please read them together with the Privacy Policy."
      sections={SECTIONS}
    >
      <h2 id="about">1. About these terms</h2>
      <p>
        Provecho is run by <LegalValue value={LEGAL.entityName} />, <LegalValue value={LEGAL.address} /> (&ldquo;we&rdquo;,
        &ldquo;us&rdquo;). By creating a profile or using the service you agree to these terms and to our{' '}
        <Link href="/privacy">Privacy Policy</Link>. If you do not agree, please do not use Provecho.
      </p>

      <h2 id="service">2. What Provecho is, and is not</h2>
      <p>
        Provecho is an online platform that lets people with surplus food (&ldquo;donors&rdquo;) list it, lets verified
        organisations such as NGOs, shelters and community kitchens (&ldquo;receivers&rdquo;) request it, and lets
        volunteers help carry it.
      </p>
      <p>
        <strong>We do not prepare, inspect, store, handle or transport food.</strong> Donations are made directly
        between donors and receivers. We are not a party to that exchange and we do not guarantee the quality, safety
        or quantity of any food listed.
      </p>

      <h2 id="eligibility">3. Who can use Provecho</h2>
      <p>
        You must be at least 18 years old. If you use Provecho for an organisation, you confirm that you are allowed to
        act for it, and these terms then also bind that organisation.
      </p>

      <h2 id="account">4. Your account</h2>
      <ul>
        <li>You sign in with a one-time code or link sent to your email. Do not share it with anyone.</li>
        <li>Give accurate information, and keep it up to date.</li>
        <li>You are responsible for what is done through your account. Tell us at once if you think someone else has used it.</li>
      </ul>

      <h2 id="donors">5. If you donate food</h2>
      <ul>
        <li>
          Only list food that is safe to eat, was prepared, stored and packed hygienically, and is within its safe time.
          You must follow the food safety laws that apply to you, including the rules of the Food Safety and Standards
          Authority of India (FSSAI) on surplus food.
        </li>
        <li>
          Describe the food honestly, including allergens, how it was stored, and until when it is safe. When you tick
          the safety confirmation, you are confirming these things yourself.
        </li>
        <li>Do not list food that has been recalled, has spoiled, or that you would not serve to your own guests.</li>
        <li>Be available at the pickup address and time you give, or cancel the listing.</li>
        <li>Do not ask for or accept money or anything else in return for listed food.</li>
      </ul>

      <h2 id="receivers">6. If you receive food</h2>
      <ul>
        <li>
          Receiver organisations are checked before they can request food. Give genuine registration details and
          documents, and tell us if they change.
        </li>
        <li>
          Check the food when you collect it and before you serve it. If it looks, smells or seems unsafe, do not serve
          it, and report it to us.
        </li>
        <li>Only request what you can collect and use in time.</li>
        <li>Do not sell or trade donated food. It must be given free to the people you serve.</li>
      </ul>

      <h2 id="volunteers">7. If you volunteer</h2>
      <ul>
        <li>Only take pickups you can complete safely and on time.</li>
        <li>Keep food covered and at a safe temperature while you carry it, and follow traffic laws.</li>
        <li>Use pickup addresses only to complete that pickup, and do not keep or share them.</li>
        <li>Volunteering is unpaid. You are not our employee or agent.</li>
      </ul>

      <h2 id="conduct">8. What is not allowed</h2>
      <ul>
        <li>Giving false information, or pretending to be another person or organisation.</li>
        <li>Using anyone&rsquo;s contact details or address for anything other than the donation they relate to.</li>
        <li>Harassing, threatening or discriminating against anyone.</li>
        <li>Uploading anything unlawful, or photos of people without their permission.</li>
        <li>Trying to break, overload or get around the security of the service, or copying its data with automated tools.</li>
        <li>Using Provecho for any commercial purpose, such as reselling food.</li>
      </ul>

      <h2 id="content">9. Your content</h2>
      <p>
        You keep ownership of the listings, text and photos you add. You give us a free, non-exclusive licence to store
        and show them on Provecho for as long as they are needed to run the service. Only upload photos you took
        yourself or have the right to use.
      </p>

      <h2 id="demo">10. Sample (demo) content</h2>
      <p>
        Until real listings and organisations are available, the site shows sample listings and receivers marked
        &ldquo;Demo Data&rdquo;. They are fictional, and requests for them will not reach anyone. Their photos are illustrative stock photos
        and do not show the organisations named.
      </p>

      <h2 id="free">11. Free service</h2>
      <p>
        Provecho is free for donors, receivers and volunteers. We charge no fees and take no payments. See{' '}
        <Link href="/refunds">Payments &amp; Refunds</Link>.
      </p>

      <h2 id="liability">12. Disclaimers and liability</h2>
      <p>
        We work to keep Provecho running and safe, but the service is provided &ldquo;as is&rdquo; and may sometimes
        be unavailable. Checking receiver organisations reduces risk but does not guarantee how any person or
        organisation will act.
      </p>
      <p>
        To the extent the law allows, we are not liable for any illness, loss or damage that comes from food donated,
        received or carried through Provecho, or from the acts of donors, receivers or volunteers.{' '}
        <LegalValue value="[LIABILITY CAP AND INDEMNITY WORDING: TO BE SET BY LAWYER]" /> Nothing in these terms limits
        any liability that cannot be limited under Indian law.
      </p>

      <h2 id="ending">13. Suspension and closing your account</h2>
      <p>
        We may suspend or close an account that breaks these terms or puts others at risk, and remove listings that
        seem unsafe or misleading. You can close your account at any time by writing to us (see the{' '}
        <Link href="/privacy#rights">Privacy Policy</Link>).
      </p>

      <h2 id="law">14. Governing law</h2>
      <p>
        These terms are governed by the laws of India. Courts in {LEGAL.jurisdiction} have jurisdiction over any
        dispute.
      </p>

      <h2 id="changes">15. Changes and contact</h2>
      <p>
        We may update these terms. If a change is significant, we will tell signed-in users before it applies. Using
        Provecho after a change means you accept the new terms.
      </p>
      <p>
        Questions or complaints: Grievance Officer <LegalValue value={LEGAL.grievanceOfficer.name} />,{' '}
        <LegalValue value={LEGAL.grievanceOfficer.email} />. General help:{' '}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>
    </LegalPage>
  );
}
