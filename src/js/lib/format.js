const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const money = (n) => inr.format(Number(n) || 0);
export const dateTime = (ms) =>
  ms ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(ms) : '—';

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
export const defaultHours = () => Object.fromEntries(DAYS.map((d) => [d, { open: '09:00', close: '22:00', closed: false }]));
export const time12 = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

/** Open/closed in India time. A closing time at or before opening means "past midnight". */
export function openStatus(hours, at = new Date()) {
  if (!hours) return null;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at).map((p) => [p.type, p.value]),
  );
  const today = parts.weekday.toLowerCase();
  const yesterday = DAYS[(DAYS.indexOf(today) + 6) % 7];
  const now = `${parts.hour}:${parts.minute}`;
  const y = hours[yesterday];
  if (y && !y.closed && y.close <= y.open && now < y.close) return { open: true, until: y.close, today };
  const t = hours[today];
  if (!t || t.closed) return { open: false, today };
  const overnight = t.close <= t.open;
  const open = now >= t.open && (overnight || now < t.close);
  return { open, until: t.close, opensAt: !open && now < t.open ? t.open : undefined, today };
}

export const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
export const waNumber = (n) => {
  const d = String(n || '').replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
};
