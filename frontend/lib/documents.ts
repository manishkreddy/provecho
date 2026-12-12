import { apiBlob } from '@/services/api';

export const DOCUMENT_KINDS = [
  { value: 'registration_certificate', label: 'Registration certificate' },
  { value: 'fssai_licence', label: 'FSSAI licence' },
  { value: 'address_proof', label: 'Address proof' },
  { value: 'other', label: 'Other' },
] as const;

export const MAX_DOCUMENT_MB = 3;

export interface VerificationDocument {
  id: string;
  kind: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  /** pending until the virus check finishes; only clean files can be opened. */
  scan_status?: 'pending' | 'clean' | 'blocked';
  scan_detail?: string | null;
  created_at?: string;
}

export const canOpenDocument = (d: VerificationDocument) => d.scan_status === 'clean';

export const kindLabel = (kind: string) => DOCUMENT_KINDS.find((k) => k.value === kind)?.label ?? 'Document';

export function fileSizeLabel(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Opens a private document in a new tab. The link only lives in this browser tab and is released after a minute. */
export async function openDocument(id: string) {
  // Open the tab first so pop-up blockers see it as the result of the click.
  const tab = window.open('', '_blank');
  try {
    const blob = await apiBlob(`/organizations/documents/${id}/file`);
    const url = URL.createObjectURL(blob);
    if (tab) tab.location.href = url;
    else window.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    tab?.close();
    throw err;
  }
}
