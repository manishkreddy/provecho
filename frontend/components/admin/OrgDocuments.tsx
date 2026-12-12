'use client';

import React, { useEffect, useState } from 'react';
import { FileText, Loader2, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { VerificationDocument, canOpenDocument, fileSizeLabel, kindLabel, openDocument } from '@/lib/documents';
import { useApp } from '@/components/AppContext';
import { tr } from '@/services/i18n-labels';

interface ScannerStatus {
  engine: string | null;
  configured: boolean;
  pending: number;
  blocked: number;
  gave_up: number;
}

// One request for the whole admin page, however many organisations it lists.
let scannerStatus: Promise<ScannerStatus | null> | null = null;
function useScannerStatus() {
  const [status, setStatus] = useState<ScannerStatus | null>(null);
  useEffect(() => {
    scannerStatus ??= apiRequest<ScannerStatus>('/organizations/documents/scanner').catch(() => null);
    scannerStatus.then(setStatus);
  }, []);
  return status;
}

/** The papers an organisation sent. Only files that passed the virus check open, and opening one is recorded in the audit log. */
export function OrgDocuments({ docs }: { docs?: VerificationDocument[] }) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [error, setError] = useState<string | null>(null);
  const [list, setList] = useState<VerificationDocument[]>(docs ?? []);
  const [retrying, setRetrying] = useState<string | null>(null);
  const scanner = useScannerStatus();
  useEffect(() => setList(docs ?? []), [docs]);

  if (list.length === 0) {
    return <p className="text-sm text-provecho-muted">{T('No documents sent.')}</p>;
  }

  const retry = async (id: string) => {
    setError(null);
    setRetrying(id);
    try {
      const r = await apiRequest<{ scan_status: VerificationDocument['scan_status']; scan_detail?: string | null }>(
        `/organizations/documents/${id}/rescan`,
        { method: 'POST' },
      );
      setList((l) => l.map((d) => (d.id === id ? { ...d, ...r } : d)));
      if (r.scan_status === 'pending') setError('The virus scanner could not check it yet. Try again later.');
    } catch (e: any) {
      setError(e.message || 'Could not start the virus check.');
    } finally {
      setRetrying(null);
    }
  };

  const unchecked = list.some((d) => d.scan_status !== 'clean');

  return (
    <div className="mt-1">
      <p className="text-sm text-provecho-muted">{T('Documents (opening one is recorded):')}</p>
      {scanner && !scanner.configured && (
        <p role="alert" className="text-xs text-red-700 mt-1">
          A virus scanner is required (DOCUMENT_SCAN_REQUIRED) but none is set up, so documents can&apos;t be opened. Add
          CLOUDMERSIVE_API_KEY (or CLAMAV_HOST) on the server.
        </p>
      )}
      {scanner?.engine === 'built-in' && (
        <p className="text-xs text-provecho-muted mt-1">
          Basic file check only: no virus scanner is set up, so files are checked for type, scripts and attachments but not
          for other viruses.
        </p>
      )}
      <ul className="flex flex-wrap gap-2 mt-1">
        {list.map((d) => (
          <li key={d.id} className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canOpenDocument(d)}
              title={
                d.scan_status === 'blocked'
                  ? d.scan_detail || 'Blocked by the virus check'
                  : d.scan_status === 'clean'
                    ? 'Virus check passed'
                    : 'Not checked for viruses yet'
              }
              onClick={() => {
                setError(null);
                openDocument(d.id).catch((e) => setError(e.message || T('Could not open the file.')));
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                d.scan_status === 'blocked'
                  ? 'border-red-200 bg-red-50 text-red-700 cursor-not-allowed'
                  : d.scan_status === 'clean'
                    ? 'border-provecho-border bg-provecho-tint text-provecho-primary hover:underline'
                    : 'border-provecho-border bg-provecho-light text-provecho-muted cursor-not-allowed'
              }`}
            >
              {d.scan_status === 'clean' ? (
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              ) : d.scan_status === 'blocked' ? (
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {kindLabel(d.kind)} · {fileSizeLabel(d.size_bytes)}
              {d.scan_status === 'blocked' && ' · blocked'}
              {d.scan_status === 'pending' && ' · checking'}
            </button>
            {d.scan_status === 'pending' && scanner?.configured && (
              <button
                type="button"
                onClick={() => retry(d.id)}
                disabled={retrying === d.id}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-provecho-primary hover:underline disabled:opacity-60"
                aria-label={`Check ${kindLabel(d.kind)} for viruses now`}
              >
                {retrying === d.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
                Check now
              </button>
            )}
          </li>
        ))}
      </ul>
      {list.some((d) => d.scan_status === 'blocked') && (
        <p className="text-xs text-red-700 mt-1">
          {list.filter((d) => d.scan_status === 'blocked').map((d) => d.scan_detail).filter(Boolean).join(' · ') || 'A file was blocked by the virus check.'}{' '}
          Approve only after they replace it.
        </p>
      )}
      {unchecked && <p className="text-xs text-provecho-muted mt-1">Approving needs every document to pass the virus check.</p>}
      {error && <p role="alert" className="text-xs text-red-700 mt-1">{error}</p>}
    </div>
  );
}
