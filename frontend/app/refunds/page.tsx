import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';
import Link from 'next/link';
import { LegalPage } from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';
import { COST_SHARING_RULE } from '@/lib/costs';

export const metadata: Metadata = pageMeta(
  '/refunds',
  'Payments & Refunds',
  'Provecho is free, charges no fees and takes no payments, so there is nothing to refund.',
);

export default function RefundsPage() {
  return (
    <LegalPage
      title="Payments & Refunds"
      summary="Provecho is free. We charge no fees, take no payments and sell nothing, so there is nothing for us to refund."
    >
      <h2 id="no-payments">No payments, no fees</h2>
      <ul>
        <li>Listing, requesting and collecting food through Provecho costs nothing.</li>
        <li>There are no subscriptions, service charges, platform fees or hidden costs.</li>
        <li>The site does not ask for card, UPI or bank details.</li>
        <li>Donated food must be given free. Nobody may charge for it (see the <Link href="/terms#donors">Terms of Use</Link>).</li>
      </ul>

      <h2 id="delivery-costs">Delivery costs</h2>
      <p>{COST_SHARING_RULE}</p>
      <p>
        See <Link href="/delivery-fund">how delivery costs are worked out</Link> for the formula and the community fund&apos;s
        public books.
      </p>

      <h2 id="asked-to-pay">If someone asks you to pay</h2>
      <p>
        Nobody acting for Provecho will ask you for money. Apart from a fuel charge for a volunteer delivery that you agreed to in advance,
        if a donor, receiver, volunteer or anyone claiming to be from Provecho asks you to pay, do not pay, and tell us
        at{' '}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>

      <h2 id="future">If this changes</h2>
      <p>
        If Provecho ever starts to accept money, for example donations to support the service, we will publish a
        payment and refund policy here before we take any payment.
      </p>
    </LegalPage>
  );
}
