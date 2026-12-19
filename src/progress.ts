const STORAGE_KEY = 'nj.sessions';
const SCHEMA_VERSION = 1;
const MAX_SESSIONS = 200;

export interface SessionRecord {
  id: string;
  startedAt: number; // epoch ms
  day: string; // 'YYYY-MM-DD' lokal
  techniqueId: string;
  roundsPlanned: number;
  roundsDone: number;
  durationSec: number;
  completed: boolean;
}

export interface ProgressStats {
  sessionsToday: number;
  streak: number;
  totalMinutes: number;
  week: boolean[]; // Senin..Minggu minggu ini
  sessions: SessionRecord[];
}

interface StoredShape {
  schemaVersion: number;
  sessions: SessionRecord[];
}

function localDayString(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dayOf(ts: number): string {
  return localDayString(ts);
}

function readRaw(): StoredShape {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { schemaVersion: SCHEMA_VERSION, sessions: [] };
    const parsed = JSON.parse(raw) as Partial<StoredShape>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.sessions)
    ) {
      return { schemaVersion: SCHEMA_VERSION, sessions: [] };
    }
    const valid = parsed.sessions.filter(
      (s): s is SessionRecord =>
        !!s &&
        typeof s === 'object' &&
        typeof (s as SessionRecord).id === 'string' &&
        typeof (s as SessionRecord).startedAt === 'number' &&
        typeof (s as SessionRecord).day === 'string' &&
        typeof (s as SessionRecord).techniqueId === 'string' &&
        typeof (s as SessionRecord).roundsPlanned === 'number' &&
        typeof (s as SessionRecord).roundsDone === 'number' &&
        typeof (s as SessionRecord).durationSec === 'number' &&
        typeof (s as SessionRecord).completed === 'boolean'
    );
    return { schemaVersion: SCHEMA_VERSION, sessions: valid };
  } catch {
    return { schemaVersion: SCHEMA_VERSION, sessions: [] };
  }
}

function writeRaw(data: StoredShape): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // abaikan quota / private mode
  }
}

export function loadSessions(): SessionRecord[] {
  const data = readRaw();
  // urutkan terbaru dulu
  return [...data.sessions].sort((a, b) => b.startedAt - a.startedAt);
}

export function saveSession(rec: SessionRecord): void {
  const data = readRaw();
  const next = [...data.sessions, rec].sort((a, b) => a.startedAt - b.startedAt);
  // buang yang lama jika > MAX_SESSIONS
  while (next.length > MAX_SESSIONS) next.shift();
  writeRaw({ schemaVersion: SCHEMA_VERSION, sessions: next });
}

export function clearSessions(): void {
  writeRaw({ schemaVersion: SCHEMA_VERSION, sessions: [] });
}

function daysBetween(a: string, b: string): number {
  // selisih hari kalender lokal antara dua string YYYY-MM-DD
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const da = new Date(ay, am - 1, ad).getTime();
  const db = new Date(by, bm - 1, bd).getTime();
  return Math.round((db - da) / 86400000);
}

export function getStats(now: number = Date.now()): ProgressStats {
  const sessions = loadSessions();
  const todayStr = localDayString(now);

  // sesi hari ini
  const sessionsToday = sessions.filter((s) => s.day === todayStr).length;

  // total menit
  const totalSec = sessions.reduce((acc, s) => acc + s.durationSec, 0);
  const totalMinutes = Math.round(totalSec / 60);

  // streak: hari berurutan yang ada sesinya; jika hari ini belum, hitung dari kemarin
  const daySet = new Set(sessions.map((s) => s.day));
  let streak = 0;
  let cursor = todayStr;
  if (!daySet.has(cursor)) {
    // cek kemarin
    const yesterday = localDayString(now - 86400000);
    if (!daySet.has(yesterday)) {
      streak = 0;
    } else {
      cursor = yesterday;
    }
  }
  if (streak === 0 && daySet.has(cursor)) {
    // hitung mundur
    while (daySet.has(cursor)) {
      streak += 1;
      const [y, m, d] = cursor.split('-').map(Number);
      const prev = new Date(y, m - 1, d - 1);
      cursor = localDayString(prev.getTime());
      // pengaman
      if (streak > 3650) break;
    }
  }

  // week: Senin..Minggu minggu ini (lokal)
  const nowDate = new Date(now);
  const dayIdx = (nowDate.getDay() + 6) % 7; // 0=Senin .. 6=Minggu
  const monday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate() - dayIdx
  );
  const week: boolean[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i
    );
    const ds = localDayString(d.getTime());
    week.push(daySet.has(ds));
  }

  return {
    sessionsToday,
    streak,
    totalMinutes,
    week,
    sessions,
  };
}

export function exportJSON(): string {
  const data = readRaw();
  return JSON.stringify(
    { schemaVersion: SCHEMA_VERSION, sessions: data.sessions },
    null,
    2
  );
}

export function lastNDays(now: number, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(localDayString(now - i * 86400000));
  }
  return out;
}

// util kecil untuk memastikan daysBetween tidak dibuang oleh noUnusedLocals
export function _daysBetween(a: string, b: string): number {
  return daysBetween(a, b);
}
