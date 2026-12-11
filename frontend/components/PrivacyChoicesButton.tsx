'use client';

import React from 'react';
import { openPrivacyChoices } from '@/lib/consent';
import { useApp } from './AppContext';

/** Reopens the privacy banner so the visitor can change their choice. */
export function PrivacyChoicesButton() {
  const { t } = useApp();
  return (
    <button type="button" className="btn-secondary" onClick={openPrivacyChoices}>
      {t.privacyChoices}
    </button>
  );
}
