'use client';

import React, { useState } from 'react';
import { FileText } from 'lucide-react';
import { VerificationDocument, fileSizeLabel, kindLabel, openDocument } from '@/lib/documents';
import { useApp } from '@/components/AppContext';
import { localeFor, tr, trf } from '@/services/i18n-labels';

/** The papers an organisation sent. Opening one is recorded in the audit log. */
export function OrgDocuments({ docs }: { docs?: VerificationDocument[] }) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [error, setError] = useState<string | null>(null);
  if (!docs || docs.length === 0) {
    return <p className="text-sm text-provecho-muted">{T('No documents sent.')}</p>;
  }
  return (
    <div className="mt-1">
      <p className="text-sm text-provecho-muted">{T('Documents (opening one is recorded):')}</p>
      <ul className="flex flex-wrap gap-2 mt-1">
        {docs.map((d) => (
          <li key={d.id}>
            <button
              type="button"
              onClick={() => {
                setError(null);
                openDocument(d.id).catch((e) => setError(e.message || T('Could not open the file.')));
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-provecho-border bg-provecho-tint px-3 py-1 text-xs font-semibold text-provecho-primary hover:underline"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              {kindLabel(d.kind)} · {fileSizeLabel(d.size_bytes)}
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-xs text-red-700 mt-1">{error}</p>}
    </div>
  );
}
