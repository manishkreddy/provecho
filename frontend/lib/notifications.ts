export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  action_url: string | null;
  is_read: boolean;
  important: boolean | null;
  created_at: string;
}

export interface NotificationPrefs {
  in_app_enabled: boolean;
  email_enabled: boolean;
  claim_updates: boolean;
  pickup_reminders: boolean;
  nearby_food_alerts: boolean;
  email_configured: boolean;
  /** Push is on and a device is registered. */
  push_enabled?: boolean;
  /** The backend can send pushes (Firebase set up on the server). */
  push_configured?: boolean;
}

export type NotificationTone = 'safety' | 'delivery' | 'request' | 'money' | 'reminder' | 'info';

/** Groups types for the icon colour. Unknown types are shown as plain info. */
export function toneFor(type: string): NotificationTone {
  if (type.startsWith('food_safety') || type === 'pickup_problem' || type === 'task_cancelled') return 'safety';
  if (['pickup_reminder', 'expiring_soon'].includes(type)) return 'reminder';
  if (type.startsWith('cost_') || type === 'reimbursement_recorded' || type === 'community_fund') return 'money';
  if (['collected', 'picked_up', 'delivered', 'volunteer_assigned', 'volunteer_released', 'new_volunteer_task', 'no_show'].includes(type)) return 'delivery';
  if (type.startsWith('request_') || type.startsWith('listing_') || type === 'new_nearby_food') return 'request';
  return 'info';
}

export const TONE_CLASS: Record<NotificationTone, string> = {
  safety: 'bg-red-50 text-red-800',
  delivery: 'bg-sky-50 text-sky-800',
  request: 'bg-emerald-50 text-emerald-800',
  money: 'bg-amber-50 text-amber-800',
  reminder: 'bg-orange-50 text-orange-800',
  info: 'bg-slate-100 text-slate-700',
};

export interface TimeAgoText {
  notifJustNow: string;
  notifMinAgo: (n: number) => string;
  notifHoursAgo: (n: number) => string;
  notifDaysAgo: (n: number) => string;
}

const EN_TIME: TimeAgoText = {
  notifJustNow: 'just now',
  notifMinAgo: (n) => `${n} min ago`,
  notifHoursAgo: (n) => `${n} hour${n === 1 ? '' : 's'} ago`,
  notifDaysAgo: (n) => `${n} day${n === 1 ? '' : 's'} ago`,
};

/** "5 min ago", in the language of `text` (the site's translation dictionary; English when left out). */
export function timeAgo(iso: string, now = Date.now(), text: TimeAgoText = EN_TIME): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return text.notifJustNow;
  if (mins < 60) return text.notifMinAgo(mins);
  const hours = Math.round(mins / 60);
  if (hours < 24) return text.notifHoursAgo(hours);
  return text.notifDaysAgo(Math.round(hours / 24));
}
