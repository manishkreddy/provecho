import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface FormAlertProps {
  tone: 'error' | 'success' | 'info';
  title?: string;
  children: React.ReactNode;
  className?: string;
  id?: string;
}

/** Inline form feedback. Errors use role="alert" (read out at once); success and info use role="status". */
// Full class names (not built from `tone`) so Tailwind keeps these @layer classes in the build.
const TONE_CLASS = { error: 'form-alert-error', success: 'form-alert-success', info: 'form-alert-info' } as const;

export function FormAlert({ tone, title, children, className = '', id }: FormAlertProps) {
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div id={id} role={tone === 'error' ? 'alert' : 'status'} className={`form-alert ${TONE_CLASS[tone]} ${className}`}>
      <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="space-y-0.5">
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
