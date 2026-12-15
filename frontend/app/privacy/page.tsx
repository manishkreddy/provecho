import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';
import Link from 'next/link';
import { LegalPage, LegalValue } from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';

export const metadata: Metadata = pageMeta(
  '/privacy',
  'Privacy Policy',
  'What personal data Provecho collects, why, who it is shared with, and your rights.',
);

const SECTIONS = [
  { id: 'who', title: 'Who we are' },
  { id: 'collect', title: 'What we collect' },
  { id: 'not-collect', title: 'What we do not collect' },
  { id: 'why', title: 'Why we use it' },
  { id: 'sharing', title: 'Who can see it' },
  { id: 'processors', title: 'Service providers' },
  { id: 'retention', title: 'How long we keep it' },
  { id: 'security', title: 'How we protect it' },
  { id: 'rights', title: 'Your rights' },
  { id: 'children', title: 'Children' },
  { id: 'changes', title: 'Changes to this policy' },
  { id: 'contact', title: 'Contact and grievances' },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary="Provecho is a free service that connects people who have surplus food with verified receivers and volunteers in Bengaluru. This policy explains what personal data we collect to do that, and what you can ask us to do with it."
      sections={SECTIONS}
    >
      <h2 id="who">1. Who we are</h2>
      <p>
        Provecho is run by <LegalValue value={LEGAL.entityName} />, <LegalValue value={LEGAL.address} /> (&ldquo;we&rdquo;,
        &ldquo;us&rdquo;). For the purposes of India&rsquo;s Digital Personal Data Protection Act, 2023 (&ldquo;DPDP
        Act&rdquo;), we are the Data Fiduciary for the personal data described here.
      </p>

      <h2 id="collect">2. What we collect</h2>
      <p>We collect only what the service needs to work. Depending on how you use Provecho, that is:</p>
      <div className="legal-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">When</th>
              <th scope="col">Why</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Email address</td>
              <td>When you sign in</td>
              <td>To send your one-time sign-in code or link, and to identify your account. Provecho has no passwords.</td>
            </tr>
            <tr>
              <td>Name or organisation name, and your role (donor, receiver or volunteer)</td>
              <td>When you create your profile</td>
              <td>To show who a listing or request comes from, and to open the right dashboard.</td>
            </tr>
            <tr>
              <td>Preferred language</td>
              <td>When you create your profile</td>
              <td>To show the site in English, Kannada or Hindi.</td>
            </tr>
            <tr>
              <td>Food listing details: what the food is, quantity, when it was made and until when it is safe, storage, allergens, packaging, and your safety confirmation</td>
              <td>When you list food</td>
              <td>So receivers can judge whether the food suits them and is safe.</td>
            </tr>
            <tr>
              <td>Pickup location: approximate area, exact address, map pin and pickup instructions</td>
              <td>When you list food</td>
              <td>
                So the food can be collected. The approximate area is public. The exact address is shared only with
                the receiver you approve and, if a volunteer takes the pickup, that volunteer.
              </td>
            </tr>
            <tr>
              <td>Food photo (optional)</td>
              <td>When you add one to a listing</td>
              <td>
                To help receivers see the food. Photos are public. Before upload, the site re-draws the photo, which
                removes hidden data such as the GPS location your camera may have saved in it.
              </td>
            </tr>
            <tr>
              <td>Organisation details for receivers: name, registration number, address, location, and documents you submit (kept private: only you and the Provecho team can open them, and each view by the team is logged)</td>
              <td>When a receiver organisation applies to join</td>
              <td>To check that the organisation is genuine before it can request food.</td>
            </tr>
            <tr>
              <td>Requests, approvals, pickups, handover notes and in-app notifications</td>
              <td>When you use the service</td>
              <td>To run each donation from listing to handover, and to show its status.</td>
            </tr>
            <tr>
              <td>Reports you file about a listing or user</td>
              <td>If you report a problem</td>
              <td>To investigate safety problems and misuse.</td>
            </tr>
            <tr>
              <td>Technical logs: IP address, browser type, pages or API routes requested, and time</td>
              <td>Whenever you visit</td>
              <td>Kept by our hosting and sign-in providers to run, secure and debug the service.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        <strong>Your device&rsquo;s location.</strong> If you choose the &ldquo;Within 3 km&rdquo; filter on Find Food,
        your browser asks for permission to share your location. It is used only inside your browser to work out
        distances, and is not sent to us.
      </p>
      <p>
        <strong>Address search.</strong> When you search for a place while listing food, the text you type is sent to
        OpenStreetMap&rsquo;s Nominatim service to find matching places. See{' '}
        <a href="#processors">Service providers</a>.
      </p>

      <h2 id="not-collect">3. What we do not collect</h2>
      <ul>
        <li>No payment or bank details. Provecho is free and takes no payments.</li>
        <li>No passwords.</li>
        <li>No advertising, and no third-party analytics or tracking scripts.</li>
        <li>No phone number is asked for at sign-up.</li>
      </ul>

      <h2 id="why">4. Why we use it, and on what basis</h2>
      <p>
        We use your personal data only to provide Provecho: to sign you in, to list, match, request and hand over food
        safely, to verify receiver organisations, to send you notices about your donations and requests, to keep the
        service secure, and to meet our legal obligations.
      </p>
      <p>
        We process it on the basis of the consent you give when you create your profile, and, where the DPDP Act
        allows it, for legitimate uses such as complying with law or responding to a food-safety emergency. You can
        withdraw your consent at any time (see <a href="#rights">Your rights</a>). If you do, we will stop using your
        data and close your account, because the service cannot run without it.
      </p>
      <p>We do not sell your personal data, and we do not use it for advertising.</p>

      <h2 id="sharing">5. Who can see your data</h2>
      <ul>
        <li>
          <strong>Everyone, including visitors who are not signed in:</strong> active food listings with their title,
          description, quantity, safe-until time, storage and allergens, approximate area, a map position rounded to
          about 1 km, the photo, and the donor organisation&rsquo;s name if the listing belongs to one.
        </li>
        <li>
          <strong>The receiver whose request a donor approves:</strong> the exact pickup address and pickup
          instructions for that listing.
        </li>
        <li>
          <strong>A volunteer who takes a pickup:</strong> the exact pickup address for that pickup, after they take it.
        </li>
        <li>
          <strong>Provecho administrators:</strong> what they need to verify organisations, handle reports and keep the
          service safe.
        </li>
        <li>
          <strong>Authorities:</strong> if the law requires it, for example a lawful request from the police or a food
          safety authority.
        </li>
      </ul>

      <h2 id="processors">6. Service providers</h2>
      <p>
        We use the following providers to run Provecho. They process data on our behalf. Some of them store or process
        data outside India.
      </p>
      <div className="legal-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col">What it does</th>
              <th scope="col">Data involved</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Supabase</td>
              <td>Sign-in, database and photo storage (database region: Mumbai, India)</td>
              <td>All account, listing and pickup data; photos; sign-in logs</td>
            </tr>
            <tr>
              <td>Google (Gmail)</td>
              <td>Sends sign-in code emails</td>
              <td>Your email address and the code</td>
            </tr>
            <tr>
              <td>Email provider (once switched on)</td>
              <td>Sends notification emails, if you have email notifications on</td>
              <td>Your email address and the short notification text (never an exact address or a handover code)</td>
            </tr>
            <tr>
              <td>Cloudmersive (once switched on)</td>
              <td>Checks verification documents for viruses before anyone opens them (servers in North America)</td>
              <td>The document file an organisation uploads, sent only for the check</td>
            </tr>
            <tr>
              <td>Vercel</td>
              <td>Hosts the website</td>
              <td>Technical logs of page requests</td>
            </tr>
            <tr>
              <td>Render</td>
              <td>Hosts the application server (region: Singapore)</td>
              <td>Data passing through the server; technical logs</td>
            </tr>
            <tr>
              <td>OpenStreetMap Foundation</td>
              <td>Map images and address search</td>
              <td>
                Your IP address and the map area you view; the text of any address search. Governed by the{' '}
                <a href="https://osmfoundation.org/wiki/Privacy_Policy" rel="noopener noreferrer">
                  OSMF privacy policy
                </a>
                .
              </td>
            </tr>
            <tr>
              <td>Unsplash</td>
              <td>Serves the sample (demo) photos</td>
              <td>Your IP address and browser details when an image loads</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="retention">7. How long we keep it</h2>
      <p>
        We keep your account data while your account is open. You can delete your account yourself at any time on{' '}
        <Link href="/dashboard/account">Your account and data</Link>. Deleting it removes your name, email, phone hint,
        addresses and notifications straight away and ends your sign-in. Food-safety reports, review scores and records of
        deliveries stay, shown as &quot;Deleted user&quot;, because other people rely on them and we may need them to
        resolve a food-safety complaint.
      </p>
      <p>While accounts are open, we also clear these automatically:</p>
      <ul>
        <li>notifications you have read after 90 days, and any notification after one year;</li>
        <li>pickup and delivery codes 7 days after the handover ends;</li>
        <li>the exact pickup address and map point of a finished donation after 180 days (we keep only the area);</li>
        <li>our admin audit log after three years.</li>
      </ul>
      <p>Provider logs are kept for the periods those providers set.</p>

      <h2 id="security">8. How we protect it</h2>
      <ul>
        <li>All traffic to the site and server is encrypted (HTTPS).</li>
        <li>Sign-in uses one-time codes, so there are no passwords to steal.</li>
        <li>Database access rules limit who can read each record, and exact addresses are withheld until a donor approves.</li>
        <li>
          If a breach of personal data happens, we will inform affected users and the Data Protection Board of India as
          the DPDP Act and its Rules require.
        </li>
      </ul>
      <p>No system is perfectly secure, so please do not put sensitive personal information in listing text or photos.</p>

      <h2 id="rights">9. Your rights</h2>
      <p>Under the DPDP Act you can ask us to:</p>
      <ul>
        <li>tell you what personal data we hold about you and how we use it, and who we have shared it with;</li>
        <li>correct, complete or update it;</li>
        <li>erase it, and close your account;</li>
        <li>withdraw your consent, as easily as you gave it;</li>
        <li>nominate another person to exercise these rights if you die or become unable to.</li>
      </ul>
      <p>
        You can download your data and delete your account yourself on{' '}
        <Link href="/dashboard/account">Your account and data</Link>. For anything else, write to the Grievance Officer (see <a href="#contact">Contact</a>) from the email
        address on your account. We will respond within <LegalValue value="[RESPONSE PERIOD, e.g. 30 days]" />. If you are
        not satisfied with our response, you can complain to the Data Protection Board of India.
      </p>
      <p>
        You can change what this site keeps on your device at any time with <strong>Privacy choices</strong> at the
        bottom of every page. See the <Link href="/cookies">Cookie &amp; Storage Policy</Link>.
      </p>

      <h2 id="children">10. Children</h2>
      <p>
        Provecho accounts are for people aged 18 or over. We do not knowingly collect personal data from children. If
        you believe a child has created an account, please contact us and we will delete it.
      </p>

      <h2 id="changes">11. Changes to this policy</h2>
      <p>
        If we change this policy, we will update the effective date above. If the change is significant, we will tell
        signed-in users on the site or by email before it applies.
      </p>

      <h2 id="contact">12. Contact and grievances</h2>
      <p>
        Grievance Officer: <LegalValue value={LEGAL.grievanceOfficer.name} />
        <br />
        Email: <LegalValue value={LEGAL.grievanceOfficer.email} />
        <br />
        Post: <LegalValue value={LEGAL.entityName} />, <LegalValue value={LEGAL.address} />
      </p>
      <p>
        For general help, write to <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>
    </LegalPage>
  );
}
