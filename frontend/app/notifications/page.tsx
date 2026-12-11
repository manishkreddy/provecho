'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { apiRequest } from '@/services/api';

export default function NotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const loadNotifications = async () => {
    try {
      const data = await apiRequest<any[]>('/notifications');
      setItems(data);
    } catch {
      setNotice('Sign in to view your real-time notification centre.');
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    loadNotifications();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold flex items-center gap-2.5">
            <Bell className="w-7 h-7 text-provecho-primary" aria-hidden="true" />
            <span>Notification Centre</span>
          </h1>
          <button
            type="button"
            onClick={markAllRead}
            className="touch-target px-4 py-2 rounded-xl border border-emerald-200 text-sm font-semibold flex items-center gap-1.5 hover:bg-provecho-light"
          >
            <CheckCheck className="w-4 h-4" aria-hidden="true" />
            <span>Mark all as read</span>
          </button>
        </div>

        {notice && (
          <div role="status" className="p-4 rounded-2xl bg-provecho-light border border-emerald-200 text-provecho-primary text-sm">
            {notice}
          </div>
        )}

        <div className="bg-white rounded-3xl border border-emerald-100 divide-y divide-emerald-100">
          {items.length === 0 ? (
            <p className="p-6 text-sm text-provecho-muted">You have no notifications right now.</p>
          ) : (
            items.map((n) => (
              <div key={n.id} className={`p-5 ${n.is_read ? 'opacity-75' : 'bg-provecho-light/30'}`}>
                <p className="font-bold text-provecho-text">{n.title}</p>
                <p className="text-sm text-provecho-muted mt-1">{n.body}</p>
                <p className="text-xs text-provecho-muted mt-2">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
