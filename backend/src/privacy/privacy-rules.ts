import { BadRequestException } from '@nestjs/common';

/**
 * Small privacy helpers shared by the auth guard, sign-up and the privacy
 * module. Kept free of other module imports so the guard can use them.
 */
type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount?: number | null }> };

export const CONSENT_TYPES = ['terms_privacy', 'device_storage'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];
const CONSENT_CHOICES: Record<ConsentType, string[]> = {
  terms_privacy: ['accepted', 'withdrawn'],
  device_storage: ['essential', 'all'],
};

/** The sentence a person types to confirm they want their account deleted. */
export const DELETE_CONFIRMATION = 'DELETE MY ACCOUNT';

export async function recordConsent(
  db: Queryable,
  userId: string,
  type: ConsentType,
  choice: string,
  version: string,
) {
  if (!CONSENT_CHOICES[type]?.includes(choice)) {
    throw new BadRequestException(`"${choice}" isn't a valid choice for ${type}`);
  }
  const { rows } = await db.query(
    `INSERT INTO consent_records (user_id, consent_type, choice, document_version)
     VALUES ($1, $2, $3, $4) RETURNING id, consent_type, choice, document_version, created_at`,
    [userId, type, choice, version.slice(0, 40)],
  );
  return rows[0];
}

// ---------------------------------------------------------------------------
// Admin two-step sign-in (Supabase TOTP factors).
// ---------------------------------------------------------------------------

export interface AdminMfaState {
  /** The admin has a verified authenticator app. */
  enrolled: boolean;
  /** Admin tools need a two-step session: once enrolled, or always if ADMIN_MFA_REQUIRED=true. */
  required: boolean;
  /** This session was signed in with the second step (aal2). */
  satisfied: boolean;
}

export async function adminMfaState(db: Queryable, authUserId: string, aal: unknown): Promise<AdminMfaState> {
  const { rows } = await db.query(
    `SELECT CASE WHEN to_regclass('auth.mfa_factors') IS NULL THEN FALSE
            ELSE EXISTS (SELECT 1 FROM auth.mfa_factors WHERE user_id = $1 AND status = 'verified') END AS enrolled`,
    [authUserId],
  );
  const enrolled = Boolean(rows[0]?.enrolled);
  const required = enrolled || process.env.ADMIN_MFA_REQUIRED === 'true';
  return { enrolled, required, satisfied: aal === 'aal2' };
}
