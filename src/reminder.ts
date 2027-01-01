// Pengingat latihan lewat aplikasi kalender HP (tanpa server, tanpa Notification API).
export const REMINDER_KEY = 'nj.reminders';
export const DEFAULT_TIMES: [string, string] = ['07:00', '21:00'];
const APP_URL = 'https://breath-ar.napasjernih.workers.dev/';
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isTime(v: unknown): v is string {
  return typeof v === 'string' && TIME_RE.test(v);
}

export function loadTimes(): [string, string] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(REMINDER_KEY) ?? 'null');
    if (Array.isArray(raw)) {
      return [
        isTime(raw[0]) ? raw[0] : DEFAULT_TIMES[0],
        isTime(raw[1]) ? raw[1] : DEFAULT_TIMES[1],
      ];
    }
  } catch {
    // abaikan
  }
  return [...DEFAULT_TIMES];
}

export function saveTimes(times: [string, string]): void {
  try {
    localStorage.setItem(REMINDER_KEY, JSON.stringify(times));
  } catch {
    // abaikan
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Waktu lokal "mengambang" format iCalendar: 20261223T070000 */
function localStamp(d: Date): string {
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `T${pad(d.getHours())}${pad(d.getMinutes())}00`
  );
}

/** Kejadian pertama: hari ini, atau besok bila jamnya sudah lewat. */
export function firstOccurrence(time: string, now: Date = new Date()): Date {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

export function buildICS(time: string, slot: number, title: string, body: string, now = new Date()): string {
  const start = firstOccurrence(time, now);
  const utc = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Napas Jernih AR//ID',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:napas-jernih-${slot}@breathar.vercel.app`,
    `DTSTAMP:${utc}`,
    `DTSTART:${localStamp(start)}`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(`${body}\n${APP_URL}`)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(body)}`,
    'TRIGGER:-PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function googleCalendarUrl(time: string, title: string, body: string, now = new Date()): string {
  const start = firstOccurrence(time, now);
  const end = new Date(start.getTime() + 5 * 60_000);
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    details: `${body}\n${APP_URL}`,
    dates: `${localStamp(start)}/${localStamp(end)}`,
    recur: 'RRULE:FREQ=DAILY',
  });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz) q.set('ctz', tz);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export function downloadICS(time: string, slot: number, title: string, body: string): void {
  const blob = new Blob([buildICS(time, slot, title, body)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Napas Jernih ${time.replace(':', '')}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
