/**
 * Facts the legal pages (privacy, terms, cookies, refunds) depend on.
 *
 * Values in [SQUARE BRACKETS] are placeholders the site owner must fill in
 * before these pages are relied on. The pages show a "draft" notice for as long
 * as LEGAL_DRAFT is true. Set it to false only after a lawyer has reviewed the
 * text and every placeholder below has a real value.
 */
export const LEGAL_DRAFT = true;

export const LEGAL = {
  /** Who runs Provecho: a registered society, trust, Section 8 company, or an individual. */
  entityName: '[LEGAL ENTITY NAME]',
  /** Postal address for legal notices. */
  address: '[REGISTERED POSTAL ADDRESS, BENGALURU, KARNATAKA, INDIA]',
  /** General contact. Confirm this mailbox exists and is monitored before launch. */
  contactEmail: 'support@provecho.org',
  /** Person who answers privacy questions and grievances (DPDP Act 2023, IT Act 2000 rules). */
  grievanceOfficer: {
    name: '[GRIEVANCE OFFICER NAME]',
    email: '[GRIEVANCE OFFICER EMAIL]',
  },
  /** Date the published version takes effect. */
  effectiveDate: '[EFFECTIVE DATE]',
  /** Date this draft text was last checked against the code. */
  draftedOn: '11 December 2026',
  /** Courts named in the Terms. */
  jurisdiction: 'Bengaluru, Karnataka',
} as const;

export const LEGAL_PAGES = [
  { href: '/privacy', title: 'Privacy Policy' },
  { href: '/terms', title: 'Terms of Use' },
  { href: '/cookies', title: 'Cookie & Storage Policy' },
  { href: '/refunds', title: 'Payments & Refunds' },
] as const;

/**
 * Version of the Terms and Privacy Policy people agree to. Stored with each
 * consent record on the server, so change it whenever the text changes.
 */
export const LEGAL_VERSION = '2026-12-11-draft';
