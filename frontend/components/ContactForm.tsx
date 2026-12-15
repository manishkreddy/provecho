'use client';

import React, { useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { FormAlert } from './FormAlert';
import { SUPPORT_EMAIL } from './SiteChrome';
import { apiRequest } from '@/services/api';

const TOPICS: { value: string; label: string }[] = [
  { value: 'general', label: 'General question' },
  { value: 'donate', label: 'Donating food' },
  { value: 'receive', label: 'Receiving food (NGO or shelter)' },
  { value: 'volunteer', label: 'Volunteering' },
  { value: 'partnership', label: 'Partnership or media' },
  { value: 'problem', label: 'Something is not working' },
];

type Errors = Partial<Record<'name' | 'email' | 'message', string>>;

function validate(f: { name: string; email: string; message: string }): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = 'Enter your name.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'Enter an email address we can reply to, like name@example.com.';
  if (f.message.trim().length < 10) e.message = 'Write a little more so we can help (at least 10 characters).';
  return e;
}

export function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', topic: 'general', message: '', website: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [failMsg, setFailMsg] = useState('');
  const openedAt = useRef(Date.now());
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const found = validate(form);
    setErrors(found);
    const first = (['name', 'email', 'message'] as const).find((k) => found[k]);
    if (first) {
      document.getElementById(`contact-${first}`)?.focus();
      return;
    }
    setState('sending');
    try {
      await apiRequest('/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          topic: form.topic,
          message: form.message.trim(),
          website: form.website,
          elapsedMs: Date.now() - openedAt.current,
        }),
      });
      setState('sent');
    } catch (err: any) {
      setFailMsg(
        err?.status === 429
          ? 'You have sent several messages in a short time. Please wait a few minutes and try again.'
          : err?.message || 'Your message could not be sent.',
      );
      setState('failed');
    }
  };

  if (state === 'sent') {
    return (
      <FormAlert tone="success" title="Thank you, your message is on its way.">
        We will reply to {form.email.trim()} as soon as we can.
      </FormAlert>
    );
  }

  const describe = (k: keyof Errors) => (errors[k] ? `contact-${k}-error` : undefined);

  return (
    <form onSubmit={submit} noValidate className="card p-6 sm:p-8 space-y-5" aria-describedby={state === 'failed' ? 'contact-failed' : undefined}>
      {state === 'failed' && (
        <FormAlert tone="error" id="contact-failed" title="Message not sent">
          {failMsg} You can also email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="underline font-semibold">
            {SUPPORT_EMAIL}
          </a>
          .
        </FormAlert>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="contact-name" className="block font-semibold mb-2">Your name</label>
          <input id="contact-name" className="field" autoComplete="name" maxLength={100} value={form.name}
            onChange={(e) => set('name', e.target.value)} aria-invalid={errors.name ? true : undefined} aria-describedby={describe('name')} />
          {errors.name && <p id="contact-name-error" className="mt-1.5 text-sm font-semibold text-red-700">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="contact-email" className="block font-semibold mb-2">Email</label>
          <input id="contact-email" type="email" className="field" autoComplete="email" maxLength={254} value={form.email}
            onChange={(e) => set('email', e.target.value)} aria-invalid={errors.email ? true : undefined} aria-describedby={describe('email')} />
          {errors.email && <p id="contact-email-error" className="mt-1.5 text-sm font-semibold text-red-700">{errors.email}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="contact-topic" className="block font-semibold mb-2">What is it about?</label>
        <select id="contact-topic" className="field" value={form.topic} onChange={(e) => set('topic', e.target.value)}>
          {TOPICS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="contact-message" className="block font-semibold mb-2">Message</label>
        <textarea id="contact-message" className="field min-h-40" maxLength={3000} value={form.message}
          onChange={(e) => set('message', e.target.value)} aria-invalid={errors.message ? true : undefined} aria-describedby={describe('message')} />
        <div className="mt-1.5 flex justify-between gap-3 text-sm">
          {errors.message ? <p id="contact-message-error" className="font-semibold text-red-700">{errors.message}</p> : <span />}
          <span className="text-provecho-muted">{form.message.length}/3000</span>
        </div>
      </div>
      {/* Left empty by people. Hidden from screen readers and keyboards; bots that fill it are ignored. */}
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set('website', e.target.value)} />
      </div>
      <button type="submit" className="btn-primary" disabled={state === 'sending'}>
        {state === 'sending' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
        {state === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
