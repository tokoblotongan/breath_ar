export interface WeekRowProps {
  week: boolean[]; // 7 nilai, Senin..Minggu
  todayIndex: number; // 0..6 (0=Senin)
}

import { lang, tx } from './locales';

const LABELS = lang === 'en' ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'S', 'R', 'K', 'J', 'S', 'M'];

export default function WeekRow({ week, todayIndex }: WeekRowProps) {
  return (
    <div className="week-row" role="list" aria-label={tx('Minggu ini', 'This week')}>
      {LABELS.map((label, i) => {
        const done = !!week[i];
        const isToday = i === todayIndex;
        return (
          <div
            key={i}
            role="listitem"
            className={
              'week-cell' +
              (done ? ' week-cell-done' : '') +
              (isToday ? ' week-cell-today' : '')
            }
            title={`${label}${isToday ? tx(' (hari ini)', ' (today)') : ''}`}
          >
            <span className="week-star">{done ? '★' : ''}</span>
            <span className="week-label">{label}</span>
          </div>
        );
      })}
    </div>
  );
}
