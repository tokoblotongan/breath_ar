export interface WeekRowProps {
  week: boolean[]; // 7 nilai, Senin..Minggu
  todayIndex: number; // 0..6 (0=Senin)
}

const LABELS = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];

export default function WeekRow({ week, todayIndex }: WeekRowProps) {
  return (
    <div className="week-row" role="list" aria-label="Minggu ini">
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
            title={`${label}${isToday ? ' (hari ini)' : ''}`}
          >
            <span className="week-star">{done ? '★' : ''}</span>
            <span className="week-label">{label}</span>
          </div>
        );
      })}
    </div>
  );
}
