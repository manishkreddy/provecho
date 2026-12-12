'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, Lock, ShieldAlert, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { FormAlert } from '@/components/FormAlert';
import { apiRequest } from '@/services/api';
import { useApp } from '@/components/AppContext';
import { stripImageMetadata } from '@/lib/image';
import {
  DOCUMENT_KINDS,
  MAX_DOCUMENT_MB,
  VerificationDocument,
  canOpenDocument,
  fileSizeLabel,
  kindLabel,
  openDocument,
} from '@/lib/documents';

/** Lets an organisation send the papers that prove who it is. They are private: only this person and the Provecho team can open them. */
const KIND_KEY = {
  registration_certificate: 'docKindRegistration',
  fssai_licence: 'docKindFssai',
  address_proof: 'docKindAddress',
  other: 'docKindOther',
} as const;

export function VerificationDocuments({ disabled = false }: { disabled?: boolean }) {
  const { t } = useApp();
  const kindText = (k: string) => (k in KIND_KEY ? t[KIND_KEY[k as keyof typeof KIND_KEY]] : kindLabel(k));
  const [docs, setDocs] = useState<VerificationDocument[] | null>(null);
  const [kind, setKind] = useState<string>('registration_certificate');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiRequest<VerificationDocument[]>('/organizations/mine/documents')
      .then(setDocs)
      .catch(() => setDocs([]));
  }, []);

  // While a file is still being checked for viruses, look again every 15 seconds (for up to 10 minutes).
  const anyPending = (docs ?? []).some((d) => d.scan_status === 'pending');
  useEffect(() => {
    if (!anyPending) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (tries > 40) return window.clearInterval(timer);
      apiRequest<VerificationDocument[]>('/organizations/mine/documents').then(setDocs).catch(() => undefined);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [anyPending]);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > 25 * 1024 * 1024) return setError('That file is too large.');
    setBusy(true);
    try {
      let body: Blob = file;
      let name = file.name;
      if (file.type.startsWith('image/')) {
        // Photos are re-drawn so their hidden location data is dropped.
        const clean = await stripImageMetadata(file, 2000, 0.85);
        if (!clean) throw new Error('This image could not be read. Try a PDF or another photo.');
        body = clean;
        name = name.replace(/\.[^.]+$/, '') + '.jpg';
      }
      if (body.size > MAX_DOCUMENT_MB * 1024 * 1024) throw new Error(`Each file can be up to ${MAX_DOCUMENT_MB} MB.`);
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', body, name);
      const saved = await apiRequest<VerificationDocument>('/organizations/mine/documents', { method: 'POST', body: form });
      setDocs((d) => [...(d ?? []), saved]);
    } catch (err: any) {
      setError(err.message || 'Could not upload the file.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/organizations/mine/documents/${id}`, { method: 'DELETE' });
      setDocs((d) => (d ?? []).filter((x) => x.id !== id));
    } catch (err: any) {
      setError(err.message || 'Could not remove the file.');
    }
  };

  const open = async (id: string) => {
    setError(null);
    try {
      await openDocument(id);
    } catch (err: any) {
      setError(err.message || 'Could not open the file.');
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-provecho-border p-6 space-y-4" aria-labelledby="docs-heading">
      <div>
        <h2 id="docs-heading" className="text-xl font-bold">{t.docsTitle}</h2>
        <p className="text-sm text-provecho-muted mt-1 flex items-start gap-1.5">
          <Lock className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{t.docsIntro} {t.docsScanNote}</span>
        </p>
      </div>

      {error && <FormAlert tone="error">{error}</FormAlert>}

      {docs === null ? (
        <div className="h-12 rounded-2xl bg-provecho-light animate-pulse" aria-label="Loading" />
      ) : docs.length === 0 ? (
        <p className="text-sm text-provecho-muted">{t.docsNone}</p>
      ) : (
        <ul className="divide-y divide-provecho-border">
          {docs.map((d) => (
            <li key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => open(d.id)}
                  disabled={!canOpenDocument(d)}
                  className="flex items-center gap-2 text-left font-semibold text-provecho-primary hover:underline disabled:no-underline disabled:cursor-default disabled:text-provecho-text"
                >
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {kindText(d.kind)}
                    <span className="block text-xs font-normal text-provecho-muted">{d.file_name} · {fileSizeLabel(d.size_bytes)}</span>
                  </span>
                </button>
                <ScanBadge status={d.scan_status} />
              </div>
              <button
                type="button"
                onClick={() => remove(d.id)}
                disabled={disabled}
                className="touch-target inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 disabled:opacity-50"
                aria-label={`${t.docsRemove}: ${kindText(d.kind)}, ${d.file_name}`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" /> {t.docsRemove}
              </button>
            </li>
          ))}
        </ul>
      )}

      {docs !== null && docs.length < 5 && (
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="doc-kind" className="block text-sm font-semibold mb-1">{t.docsType}</label>
            <select id="doc-kind" className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
              {DOCUMENT_KINDS.map((k) => (
                <option key={k.value} value={k.value}>{kindText(k.value)}</option>
              ))}
            </select>
          </div>
          <div>
            <input
              ref={input}
              id="doc-file"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => upload(e.target.files?.[0])}
              disabled={busy || disabled}
            />
            <label htmlFor="doc-file" className={`btn-secondary cursor-pointer ${busy || disabled ? 'opacity-60 pointer-events-none' : ''}`}>
              {busy ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Upload className="w-5 h-5" aria-hidden="true" />}
              {t.docsChoose}
            </label>
          </div>
        </div>
      )}
    </section>
  );
}

function ScanBadge({ status }: { status?: VerificationDocument['scan_status'] }) {
  const { t } = useApp();
  if (status === 'clean') {
    return (
      <p className="mt-1 ml-6 inline-flex items-center gap-1 text-xs font-semibold text-green-700">
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> {t.docsScanClean}
      </p>
    );
  }
  if (status === 'blocked') {
    return (
      <p role="alert" className="mt-1 ml-6 flex items-start gap-1 text-xs font-semibold text-red-700">
        <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" /> {t.docsScanBlocked}
      </p>
    );
  }
  return (
    <p className="mt-1 ml-6 inline-flex items-center gap-1 text-xs text-provecho-muted" aria-live="polite">
      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> {t.docsScanPending}
    </p>
  );
}
