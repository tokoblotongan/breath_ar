import { useRef, useState, useCallback, useEffect } from 'react';
import { Chime } from './chime';
import { MOODS, type Mood } from './cloudCrown';
import {
  clearSessions,
  dayOf,
  exportJSON,
  getStats,
  saveSession,
  type ProgressStats,
  type SessionRecord,
} from './progress';
import {
  SMOKE_THEMES,
  TECHNIQUES,
  type SmokeTheme,
  type Technique,
} from './techniques';
import { useBreathTimer } from './useBreathTimer';
import { useFaceTracking, type VisualStyle } from './useFaceTracking';
import WeekRow from './WeekRow';

const MIN_DURATION_SEC = 20;

const CLOUD_MOODS: { id: Mood; label: string }[] = [
  { id: 'cerah', label: 'Cerah' },
  { id: 'ungu', label: 'Ungu' },
  { id: 'biru', label: 'Biru' },
];

function phaseLabel(phase: string): string {
  switch (phase) {
    case 'INHALE':
      return 'Tarik napas...';
    case 'HOLD_IN':
      return 'Tahan...';
    case 'EXHALE':
      return 'Hembuskan...';
    case 'HOLD_OUT':
      return 'Tahan...';
    default:
      return 'Siap';
  }
}

function formatPattern(t: Technique): string {
  const { INHALE, HOLD_IN, EXHALE, HOLD_OUT } = t.durations;
  return `${INHALE}-${HOLD_IN}-${EXHALE}-${HOLD_OUT}`;
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chimeRef = useRef<Chime | null>(null);
  if (!chimeRef.current) {
    chimeRef.current = new Chime();
  }

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [showPoints, setShowPoints] = useState(false);
  const [chimeOn, setChimeOn] = useState(() => chimeRef.current!.isEnabled());
  const [completedInfo, setCompletedInfo] = useState<{
    name: string;
    pattern: string;
    rounds: number;
  } | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const [technique, setTechnique] = useState<Technique>(TECHNIQUES[0]);
  const [style, setStyle] = useState<VisualStyle>('asap');
  const [theme, setTheme] = useState<SmokeTheme>(SMOKE_THEMES[0]);
  const [mood, setMood] = useState<Mood>('cerah');

  const techniqueRef = useRef(technique);
  techniqueRef.current = technique;
  const lastPhaseRef = useRef<string>('IDLE');
  const sessionStartRef = useRef<number | null>(null);
  const currentRoundRef = useRef<number>(0);
  const clearSmokeRef = useRef<() => void>(() => {});
  const triggerStarsRef = useRef<() => void>(() => {});
  const clearStarsRef = useRef<() => void>(() => {});

  const loadStats = useCallback(() => {
    setStats(getStats(Date.now()));
  }, []);

  const finalizeSession = useCallback((completed: boolean) => {
    const startTs = sessionStartRef.current;
    if (startTs === null) return;
    sessionStartRef.current = null;

    const now = Date.now();
    const durationSec = Math.max(0, Math.round((now - startTs) / 1000));
    if (durationSec < MIN_DURATION_SEC) {
      currentRoundRef.current = 0;
      return;
    }

    const t = techniqueRef.current;
    const roundsPlanned = t.rounds;
    const roundsDone = completed
      ? roundsPlanned
      : Math.min(roundsPlanned, Math.max(0, currentRoundRef.current - 1));

    const rec: SessionRecord = {
      id: `${startTs}-${Math.random().toString(36).slice(2, 8)}`,
      startedAt: startTs,
      day: dayOf(startTs),
      techniqueId: t.id,
      roundsPlanned,
      roundsDone,
      durationSec,
      completed,
    };
    saveSession(rec);
    currentRoundRef.current = 0;
  }, []);

  const handleSessionFinish = useCallback(() => {
    const t = techniqueRef.current;
    lastPhaseRef.current = 'IDLE';
    setCompletedInfo({
      name: t.name,
      pattern: formatPattern(t),
      rounds: t.rounds,
    });
    finalizeSession(true);
    loadStats();
    chimeRef.current?.done();
    clearSmokeRef.current();
    triggerStarsRef.current();
  }, [finalizeSession, loadStats]);

  const {
    state: breath,
    timerRef,
    start: startBreath,
    stop: stopBreath,
  } = useBreathTimer(technique, handleSessionFinish);

  const {
    debug,
    startCamera,
    stopCamera,
    clearSmoke,
    triggerStars,
    clearStars,
  } = useFaceTracking(
    videoRef,
    canvasRef,
    timerRef,
    showPoints,
    style,
    theme.colors,
    mood,
    stopBreath
  );

  clearSmokeRef.current = clearSmoke;
  triggerStarsRef.current = triggerStars;
  clearStarsRef.current = clearStars;

  useEffect(() => {
    if (breath.running) {
      currentRoundRef.current = breath.putaran;
    }
  }, [breath.running, breath.putaran]);

  useEffect(() => {
    const prev = lastPhaseRef.current;
    const cur = breath.phase;
    if (prev !== cur) {
      if (cur === 'INHALE')
        chimeRef.current?.inhale(techniqueRef.current.durations.INHALE);
      else if (cur === 'HOLD_IN' || cur === 'HOLD_OUT') chimeRef.current?.hold();
      else if (cur === 'EXHALE')
        chimeRef.current?.exhale(techniqueRef.current.durations.EXHALE);
      lastPhaseRef.current = cur;
    }
  }, [breath.phase]);

  const handleStartCamera = useCallback(async () => {
    setCameraStarting(true);
    const ok = await startCamera();
    setCameraStarting(false);
    setCameraOn(ok);
  }, [startCamera]);

  const handleStopCamera = useCallback(() => {
    if (sessionStartRef.current !== null) {
      currentRoundRef.current = timerRef.current.putaran;
      finalizeSession(false);
      loadStats();
    }
    setCameraOn(false);
    setCompletedInfo(null);
    lastPhaseRef.current = 'IDLE';
    stopCamera();
    clearStars();
  }, [timerRef, finalizeSession, loadStats, stopCamera, clearStars]);

  const handleStartBreath = useCallback(() => {
    if (!cameraOn) return;
    chimeRef.current?.unlock();
    setCompletedInfo(null);
    clearStars();
    lastPhaseRef.current = 'IDLE';
    sessionStartRef.current = Date.now();
    currentRoundRef.current = 1;
    startBreath();
  }, [cameraOn, clearStars, startBreath]);

  const handleStopBreath = useCallback(() => {
    if (sessionStartRef.current !== null) {
      currentRoundRef.current = timerRef.current.putaran;
      finalizeSession(false);
      loadStats();
    }
    stopBreath();
    clearSmoke();
    clearStars();
    lastPhaseRef.current = 'IDLE';
    setCompletedInfo(null);
  }, [timerRef, finalizeSession, loadStats, stopBreath, clearSmoke, clearStars]);

  const handleDismissComplete = useCallback(() => {
    stopBreath();
    clearSmoke();
    clearStars();
    lastPhaseRef.current = 'IDLE';
    setCompletedInfo(null);
  }, [stopBreath, clearSmoke, clearStars]);

  const handleToggleChime = useCallback(() => {
    setChimeOn((prev) => {
      const next = !prev;
      chimeRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const handleToggleProgress = useCallback(() => {
    setProgressOpen((open) => {
      const next = !open;
      if (next) loadStats();
      else setConfirmClear(false);
      return next;
    });
  }, [loadStats]);

  const handleExport = useCallback(() => {
    const json = exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Riwayat Napas Jernih.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const handleConfirmClear = useCallback(() => {
    clearSessions();
    setConfirmClear(false);
    loadStats();
  }, [loadStats]);

  const handleTechniqueChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      if (breath.running) return;
      const found = TECHNIQUES.find((item) => item.id === e.target.value);
      if (found) setTechnique(found);
    },
    [breath.running]
  );

  const todayIndex = (new Date().getDay() + 6) % 7; // 0=Senin..6=Minggu

  return (
    <div className="app">
      <h1>Napas Jernih AR — Uji Kamera</h1>

      <div className="controls">
        {!cameraOn ? (
          <button onClick={handleStartCamera} disabled={cameraStarting}>
            Mulai Kamera
          </button>
        ) : (
          <button onClick={handleStopCamera}>Hentikan Kamera</button>
        )}
        <button
          type="button"
          className="chime-btn"
          onClick={handleToggleChime}
          aria-label={chimeOn ? 'Matikan lonceng' : 'Nyalakan lonceng'}
          title={chimeOn ? 'Lonceng aktif' : 'Lonceng mati'}
          aria-pressed={chimeOn}
        >
          {chimeOn ? '🔔' : '🔕'}
        </button>

        {!breath.running ? (
          <button onClick={handleStartBreath} disabled={!cameraOn}>
            Mulai Napas
          </button>
        ) : (
          <button className="btn-stop" onClick={handleStopBreath}>
            Berhenti
          </button>
        )}
      </div>

      <div className="options-card">
        <div className="option-row">
          <label htmlFor="technique-select" className="option-label">
            Teknik
          </label>
          <select
            id="technique-select"
            className="technique-select"
            value={technique.id}
            disabled={breath.running}
            onChange={handleTechniqueChange}
          >
            {TECHNIQUES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({formatPattern(t)} • {t.rounds}x)
              </option>
            ))}
          </select>
        </div>

        <div className="option-row">
          <span className="option-label">Gaya</span>
          <div className="style-buttons" role="group" aria-label="Gaya visual">
            <button
              type="button"
              className={`theme-btn ${style === 'asap' ? 'active' : ''}`}
              aria-pressed={style === 'asap'}
              onClick={() => setStyle('asap')}
            >
              Asap
            </button>
            <button
              type="button"
              className={`theme-btn ${style === 'awan' ? 'active' : ''}`}
              aria-pressed={style === 'awan'}
              onClick={() => setStyle('awan')}
            >
              Awan
            </button>
          </div>
        </div>

        {style === 'asap' ? (
          <div className="option-row">
            <span className="option-label">Warna</span>
            <div className="theme-buttons" role="group" aria-label="Warna asap">
              {SMOKE_THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`theme-btn ${theme.id === item.id ? 'active' : ''}`}
                  aria-pressed={theme.id === item.id}
                  onClick={() => setTheme(item)}
                >
                  <span
                    className="theme-swatch"
                    style={{
                      background:
                        item.colors.length > 1
                          ? `linear-gradient(135deg, ${item.colors.join(', ')})`
                          : item.colors[0],
                    }}
                  />
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="option-row">
            <span className="option-label">Suasana</span>
            <div className="mood-buttons" role="group" aria-label="Suasana awan">
              {CLOUD_MOODS.map((item) => {
                const aura = MOODS[item.id].aura;
                const shade = MOODS[item.id].shade;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`theme-btn ${mood === item.id ? 'active' : ''}`}
                    aria-pressed={mood === item.id}
                    onClick={() => setMood(item.id)}
                  >
                    <span
                      className="theme-swatch"
                      style={{
                        background: `linear-gradient(135deg, rgb(${aura.join(',')}), rgb(${shade.join(',')}))`,
                      }}
                    />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="breath-hud">
        {completedInfo ? (
          <>
            <div className="breath-complete">
              Sesi selesai! {completedInfo.rounds} putaran {completedInfo.name}{' '}
              ({completedInfo.pattern}) tercapai.
            </div>
            <div className="breath-buttons">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleDismissComplete}
              >
                Selesai
              </button>
              <button
                type="button"
                onClick={handleStartBreath}
                disabled={!cameraOn}
              >
                Ulangi
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="breath-phase">{phaseLabel(breath.phase)}</div>
            <div className="breath-meta">
              <span className="breath-countdown">
                {breath.running ? breath.sisa : '-'}
              </span>
              <span className="breath-round">
                Putaran {breath.running ? breath.putaran : 0}/
                {breath.totalPutaran}
              </span>
            </div>
          </>
        )}
        <div className="breath-warning">Berhenti jika pusing.</div>
      </div>

      <div className="stage">
        <div className="mirror-wrap">
          <video ref={videoRef} autoPlay playsInline muted className="video" />
          <canvas ref={canvasRef} className="canvas" />
        </div>
      </div>

      <div className="controls">
        <label className="toggle">
          <input
            type="checkbox"
            checked={showPoints}
            onChange={(e) => setShowPoints(e.target.checked)}
          />
          Tampilkan titik
        </label>
      </div>

      {/* Chip Progres */}
      <div className="progress-chip-row">
        <button
          type="button"
          className="progress-chip"
          onClick={handleToggleProgress}
          aria-expanded={progressOpen}
        >
          Progres {progressOpen ? '▴' : '▾'}
        </button>
      </div>

      {progressOpen && stats && (
        <div className="progress-panel">
          <WeekRow week={stats.week} todayIndex={todayIndex} />

          <div className="progress-numbers">
            <div className="progress-num">
              <div className="progress-num-val">{stats.sessionsToday}</div>
              <div className="progress-num-label">Sesi Hari Ini</div>
            </div>
            <div className="progress-num">
              <div className="progress-num-val">{stats.streak}</div>
              <div className="progress-num-label">Beruntun</div>
            </div>
            <div className="progress-num">
              <div className="progress-num-val">{stats.totalMinutes}</div>
              <div className="progress-num-label">Total Menit</div>
            </div>
          </div>

          <div className="progress-list-title">10 Sesi Terakhir</div>
          {stats.sessions.length === 0 ? (
            <div className="progress-empty">Belum ada sesi.</div>
          ) : (
            <ul className="progress-list">
              {stats.sessions.slice(0, 10).map((s) => {
                const d = new Date(s.startedAt);
                const dateStr = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
                const min = Math.floor(s.durationSec / 60);
                const sec = s.durationSec % 60;
                const durStr = `${min}:${String(sec).padStart(2, '0')}`;
                const techName =
                  TECHNIQUES.find((t) => t.id === s.techniqueId)?.name ??
                  s.techniqueId;
                return (
                  <li key={s.id} className="progress-item">
                    <span className="progress-item-date">{dateStr}</span>
                    <span className="progress-item-tech">{techName}</span>
                    <span className="progress-item-rounds">
                      {s.roundsDone}/{s.roundsPlanned}
                    </span>
                    <span className="progress-item-dur">{durStr}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {confirmClear ? (
            <div className="progress-confirm">
              <span className="progress-confirm-text">
                Hapus semua riwayat sesi?
              </span>
              <div className="progress-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setConfirmClear(false)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={handleConfirmClear}
                >
                  Ya, hapus
                </button>
              </div>
            </div>
          ) : (
            <div className="progress-actions">
              <button type="button" onClick={handleExport}>
                Ekspor riwayat
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => setConfirmClear(true)}
              >
                Hapus riwayat
              </button>
            </div>
          )}
        </div>
      )}

      <div className="debug">
        <div>FPS layar: {debug.fps}</div>
        <div>Deteksi per detik: {debug.detectionsPerSec}</div>
        <div>Waktu deteksi: {debug.detectMs} ms</div>
        <div>Wajah terdeteksi: {debug.found ? 'Ya' : 'Tidak'}</div>
        <div>buka: {debug.buka !== null ? debug.buka.toFixed(3) : '-'}</div>
        <div>
          MULUT:{' '}
          <span
            className={
              debug.mouth === 'TERBUKA'
                ? 'mouth-open'
                : debug.mouth === 'TERTUTUP'
                ? 'mouth-closed'
                : 'mouth-neutral'
            }
          >
            {debug.mouth}
          </span>
        </div>
        {debug.error && <div className="error">{debug.error}</div>}
      </div>
    </div>
  );
}
