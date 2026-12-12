'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { UserCog } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';

/** Find people and suspend or restore their accounts. */
export function AdminUsers() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [users, setUsers] = useState<any[] | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async (query: string, r: string) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (r) params.set('role', r);
    try {
      setUsers(await apiRequest<any[]>(`/admin/users/search?${params}`));
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not load people.' });
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(q, role), 250);
    return () => clearTimeout(t);
  }, [load, q, role]);

  const toggle = async (u: any) => {
    setBusy(u.id);
    setMsg(null);
    try {
      await apiRequest(`/admin/users/${u.id}/suspend`, { method: 'PATCH', body: JSON.stringify({ isSuspended: !u.is_suspended }) });
      setMsg({ tone: 'success', text: `${u.full_name} is ${u.is_suspended ? 'restored' : 'suspended and can no longer sign in'}.` });
      await load(q, role);
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not change that account.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
      <h2 className="text-xl font-semibold flex items-center gap-2">
        <UserCog className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> People
      </h2>
      <div className="flex flex-wrap gap-3">
        <label className="flex-1 min-w-[14rem] text-sm space-y-1">
          <span className="font-semibold block">Search name or email</span>
          <input className="field" value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} />
        </label>
        <label className="text-sm space-y-1">
          <span className="font-semibold block">Role</span>
          <select className="field" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Everyone</option>
            <option value="donor">Donors</option>
            <option value="receiver">Receivers</option>
            <option value="volunteer">Volunteers</option>
            <option value="admin">Admins</option>
          </select>
        </label>
      </div>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {users?.length === 0 && <p className="text-sm text-provecho-muted">Nobody matches.</p>}
      {users && users.length > 0 && (
        <ul className="divide-y divide-emerald-50">
          {users.map((u) => (
            <li key={u.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                <strong>{u.full_name}</strong> <span className="text-provecho-muted">· {u.email} · {u.role}</span>
                {u.is_suspended && <span className="ml-2 px-2 py-0.5 rounded-full bg-red-50 text-red-800 text-xs font-bold">Suspended</span>}
              </span>
              {u.role !== 'admin' && (
                <button type="button" className="btn-secondary !py-1.5" disabled={busy === u.id} onClick={() => toggle(u)}>
                  {u.is_suspended ? 'Restore' : 'Suspend'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
