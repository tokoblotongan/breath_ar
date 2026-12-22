import { useState } from 'react';
import { Bell } from 'lucide-react';
import { t } from './locales';
import { downloadICS, googleCalendarUrl, isTime, loadTimes, saveTimes } from './reminder';
import './reminder.css';

/** Tombol lonceng di layar awal + lembar pengaturan pengingat (maksimal 2 jam). */
export default function ReminderButton() {
  const [open, setOpen] = useState(false);
  const [times, setTimes] = useState<[string, string]>(loadTimes);
  const title = t('reminder.eventTitle');
  const body = t('reminder.eventBody');

  const change = (i: 0 | 1, value: string) => {
    const next: [string, string] = [times[0], times[1]];
    next[i] = value;
    setTimes(next);
    if (isTime(next[0]) && isTime(next[1])) saveTimes(next);
  };

  return (
    <>
      <button type="button" className="rem-bell" onClick={() => setOpen(true)} aria-label={t('reminder.title')}>
        <Bell size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className="rem-backdrop" onClick={() => setOpen(false)}>
          <div
            className="rem-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={t('reminder.title')}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>{t('reminder.title')}</h2>
            <p>{t('reminder.intro')}</p>
            {([0, 1] as const).map((i) => (
              <div className="rem-slot" key={i}>
                <label>
                  <span>{t('reminder.slot', { n: i + 1 })}</span>
                  <input type="time" value={times[i]} onChange={(e) => change(i, e.target.value)} />
                </label>
                <a
                  className={'rem-primary' + (isTime(times[i]) ? '' : ' rem-disabled')}
                  href={isTime(times[i]) ? googleCalendarUrl(times[i], title, body) : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('reminder.google')}
                </a>
                <button
                  type="button"
                  className="rem-secondary"
                  disabled={!isTime(times[i])}
                  onClick={() => downloadICS(times[i], i + 1, title, body)}
                >
                  {t('reminder.file')}
                </button>
              </div>
            ))}
            <p className="rem-note">{t('reminder.note')}</p>
            <button type="button" className="rem-close" onClick={() => setOpen(false)}>
              {t('reminder.close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
