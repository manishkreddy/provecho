'use client';

import React, { useId, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from './AppContext';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  /** 'danger' for actions that are hard to undo (reject, remove). */
  tone?: 'primary' | 'danger';
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/** "Are you sure?" dialog. Cancel gets focus first so Enter never confirms by accident. */
export function ConfirmDialog({ open, title, body, confirmLabel, tone = 'primary', onConfirm, onCancel }: ConfirmDialogProps) {
  const { t } = useApp();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const cancelRef = React.useRef<HTMLButtonElement>(null);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onCancel}
      labelledBy={`${id}-title`}
      describedBy={`${id}-body`}
      initialFocus={cancelRef}
      className="max-w-md p-6 sm:p-7"
      showClose={false}
    >
      <div className="flex items-start gap-4">
        {tone === 'danger' && (
          <span className="shrink-0 w-11 h-11 rounded-full bg-red-50 text-red-700 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </span>
        )}
        <div className="space-y-2">
          <h2 id={`${id}-title`} className="text-xl text-provecho-text">
            {title}
          </h2>
          <div id={`${id}-body`} className="text-sm text-provecho-muted leading-relaxed">
            {body}
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button ref={cancelRef} type="button" className="btn-secondary !py-2.5" onClick={onCancel} disabled={busy}>
          {t.cancel}
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={busy}
          className={tone === 'danger' ? 'btn-danger' : 'btn-primary !py-2.5'}
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
