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
import PhaseIcon from './PhaseIcon';
import TechniqueCarousel from './TechniqueCarousel';
import {
  exitLabel,
  SMOKE_THEMES,
  TECHNIQUES,
  techniqueById,
  type SmokeTheme,
  type Technique,
} from './techniques';
import { useFaceTracking, type VisualStyle } from './useFaceTracking';
import { useTechniqueTimer, type BreathPhase } from './useTechniqueTimer';
import WeekRow from './WeekRow';

const MIN_DURATION_SEC = 20;

type Screen = 'beranda' | 'sesi';
type SessionStage =
  | 'preparing'
  | 'waitingFace'
  | 'countdown'
  | 'breathing'
  | 'complete';

const CLOUD_MOODS: { id: Mood; label: string }[] = [
  { id: 'cerah', label: 'Cerah' },
  { id: 'ungu', label: 'Ungu' },
  { id: 'biru', label: 'Biru' },
];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

function phaseSteps(tech: Technique): { phase: BreathPhase; dur: number }[] {
  const steps: { phase: BreathPhase; dur: number }[] = [];
  const d = tech.durations;
  if (d.INHALE > 0) steps.push({ phase: 'INHALE', dur: d.INHALE });
  if (d.HOLD_IN > 0) steps.push({ phase: 'HOLD_IN', dur: d.HOLD_IN });
  if (d.EXHALE > 0) steps.push({ phase: 'EXHALE', dur: d.EXHALE });
  if (d.HOLD_OUT > 0) steps.push({ phase: 'HOLD_OUT', dur: d.HOLD_OUT });
  return steps;
}

function phaseName(p: BreathPhase): string {
  if (p === 'INHALE') return 'Tarik';
  if (p === 'HOLD_IN') return 'Tahan';
  if (p === 'EXHALE') return 'Hembus';
  if (p === 'HOLD_OUT') return 'Tahan';
  return '';
}

function nextPhaseLabel(
  tech: Technique,
  phase: BreathPhase,
  round: number,
  totalRounds: number
): string {
  const steps = phaseSteps(tech);
  const idx = steps.findIndex((s) => s.phase === phase);
  if (idx < 0) return '';
  if (idx + 1 < steps.length) {
    const nx = steps[idx + 1];
    return `Berikutnya: ${phaseName(nx.phase)} ${nx.dur} dtk${
      nx.phase === 'EXHALE' ? ` (${exitLabel(tech.exit)})` : ''
    }`;
  }
  if (round >= totalRounds) {
    return 'Berikutnya: Selesai';
  }
  const first = steps[0];
  return `Berikutnya: ${phaseName(first.phase)} ${first.dur} dtk`;
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chimeRef = useRef<Chime | null>(null);
  if (!chimeRef.current) chimeRef.current = new Chime();

  const reducedMotion = useReducedMotion();
  const [screen, setScreen] = useState<Screen>('beranda');
  const [selectedId, setSelectedId] = useState<string>(TECHNIQUES[0].id);

  const [style, setStyle] = useState<VisualStyle>('asap');
  const [theme, setTheme] = useState<SmokeTheme>(SMOKE_THEMES[0]);
  const [mood, setMood] = useState<Mood>('cerah');

  const [showPoints, setShowPoints] = useState(false);
  const [chimeOn, setChimeOn] = useState(() => chimeRef.current!.isEnabled());
  const [progressOpen, setProgressOpen] = useState(false);
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const [stage, setStage] = useState<SessionStage>('preparing');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [faceWaitMsg, setFaceWaitMsg] = useState(false);

  const selectedTech = techniqueById(selectedId);
  const selectedTechRef = useRef(selectedTech);
  selectedTechRef.current = selectedTech;

  const lastPhaseRef = useRef<BreathPhase>('IDLE');
  const sessionDoneHandledRef = useRef(false);
  const countdownStartedRef = useRef(false);
  const countdownTimerRef = useRef<number | null>(null);
  const faceWaitStartRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number | null>(null);
  const currentRoundRef = useRef<number>(0);

  const clearSmokeRef = useRef<() => void>(() => {});
  const triggerStarsRef = useRef<() => void>(() => {});
  const clearStarsRef = useRef<() => void>(() => {});

  const loadStats = useCallback(() => {
    setStats(getStats(Date.now()));
  }, []);

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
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

    const tech = selectedTechRef.current;
    const roundsPlanned = tech.rounds;
    const roundsDone = completed
      ? roundsPlanned
      : Math.max(0, Math.min(roundsPlanned, currentRoundRef.current - 1));

    const rec: SessionRecord = {
      id: `${startTs}-${Math.random().toString(36).slice(2, 8)}`,
      startedAt: startTs,
      day: dayOf(startTs),
      techniqueId: tech.id,
      roundsPlanned,
      roundsDone,
      durationSec,
      completed,
    };
    saveSession(rec);
    currentRoundRef.current = 0;
  }, []);

  const handleSessionFinish = useCallback(() => {
    if (sessionDoneHandledRef.current) return;
    sessionDoneHandledRef.current = true;
    lastPhaseRef.current = 'IDLE';
    setStage('complete');
    chimeRef.current?.done();
    clearSmokeRef.current();
    triggerStarsRef.current();
    finalizeSession(true);
    loadStats();
  }, [finalizeSession, loadStats]);

  const {
    state: breath,
    timerRef,
    start: startBreathTimer,
    stop: stopBreathTimer,
  } = useTechniqueTimer(handleSessionFinish);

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
    stopBreathTimer
  );

  clearSmokeRef.current = clearSmoke;
  triggerStarsRef.current = triggerStars;
  clearStarsRef.current = clearStars;

  useEffect(() => {
    if (breath.running) {
      currentRoundRef.current = breath.round;
    }
  }, [breath.running, breath.round]);

  useEffect(() => {
    const prev = lastPhaseRef.current;
    const cur = breath.phase;
    if (prev !== cur) {
      if (cur === 'INHALE')
        chimeRef.current?.inhale(selectedTechRef.current.durations.INHALE);
      else if (cur === 'HOLD_IN' || cur === 'HOLD_OUT')
        chimeRef.current?.hold();
      else if (cur === 'EXHALE')
        chimeRef.current?.exhale(selectedTechRef.current.durations.EXHALE);
      lastPhaseRef.current = cur;
    }
  }, [breath.phase]);

  const beginCountdown = useCallback(() => {
    if (countdownStartedRef.current) return;
    countdownStartedRef.current = true;
    clearCountdown();
    setFaceWaitMsg(false);
    setStage('countdown');
    setCountdown(3);
    let n = 3;
    countdownTimerRef.current = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearCountdown();
        setStage('breathing');
        sessionStartRef.current = Date.now();
        currentRoundRef.current = 1;
        sessionDoneHandledRef.current = false;
        lastPhaseRef.current = 'IDLE';
        startBreathTimer(selectedTechRef.current);
      } else {
        setCountdown(n);
      }
    }, 1000);
  }, [clearCountdown, startBreathTimer]);

  // Mulai hitungan mundur saat wajah terdeteksi di tahap waitingFace
  useEffect(() => {
    if (stage === 'waitingFace' && debug.found) {
      beginCountdown();
    }
  }, [stage, debug.found, beginCountdown]);

  // Pemantau 8 detik saat menunggu wajah
  useEffect(() => {
    if (stage !== 'waitingFace') return;
    faceWaitStartRef.current = performance.now();
    setFaceWaitMsg(false);
    const t = window.setInterval(() => {
      if (countdownStartedRef.current) {
        window.clearInterval(t);
        return;
      }
      if (
        faceWaitStartRef.current !== null &&
        performance.now() - faceWaitStartRef.current > 8000
      ) {
        setFaceWaitMsg(true);
        window.clearInterval(t);
      }
    }, 250);
    return () => window.clearInterval(t);
  }, [stage]);

  // latar halaman mengikuti slide aktif saat di beranda
  useEffect(() => {
    if (screen === 'beranda') {
      document.body.style.backgroundColor = selectedTech.bg;
    } else {
      document.body.style.backgroundColor = '#0b0f14';
    }
    return () => {
      document.body.style.backgroundColor = '';
    };
  }, [screen, selectedTech.bg]);

  const handleActiveTechniqueChange = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  // Bersihkan interval countdown saat unmount
  useEffect(() => {
    return () => {
      clearCountdown();
    };
  }, [clearCountdown]);

  const handleOpenSession = useCallback(async () => {
    // 1. unlock audio SEBELUM await apa pun
    chimeRef.current?.unlock();
    // 2. reset state & pindah layar
    clearCountdown();
    countdownStartedRef.current = false;
    sessionDoneHandledRef.current = false;
    lastPhaseRef.current = 'IDLE';
    setScreen('sesi');
    setStage('preparing');
    setCameraError(null);
    setFaceWaitMsg(false);

    const ok = await startCamera();
    if (ok) {
      setStage('waitingFace');
    } else {
      setStage('preparing');
      setCameraError(
        'Kamera gagal dimulai. Periksa izin kamera lalu coba lagi.'
      );
    }
  }, [clearCountdown, startCamera]);

  const handleBackToHome = useCallback(() => {
    clearCountdown();
    countdownStartedRef.current = false;
    if (sessionStartRef.current !== null) {
      currentRoundRef.current = timerRef.current.putaran;
      finalizeSession(false);
    }
    stopBreathTimer();
    clearSmoke();
    clearStars();
    lastPhaseRef.current = 'IDLE';
    sessionDoneHandledRef.current = false;
    stopCamera();
    setStage('preparing');
    setFaceWaitMsg(false);
    setCameraError(null);
    setConfirmClear(false);
    setScreen('beranda');
    loadStats();
  }, [
    clearCountdown,
    timerRef,
    finalizeSession,
    stopBreathTimer,
    clearSmoke,
    clearStars,
    stopCamera,
    loadStats,
  ]);

  const handleManualStart = useCallback(() => {
    chimeRef.current?.unlock();
    beginCountdown();
  }, [beginCountdown]);

  const handleRepeatSession = useCallback(() => {
    chimeRef.current?.unlock();
    clearCountdown();
    clearStars();
    countdownStartedRef.current = true;
    sessionDoneHandledRef.current = false;
    lastPhaseRef.current = 'IDLE';
    sessionStartRef.current = Date.now();
    currentRoundRef.current = 1;
    setStage('breathing');
    startBreathTimer(selectedTechRef.current);
  }, [clearCountdown, clearStars, startBreathTimer]);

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

  const renderVisualOptions = () => (
    <div className="options-card">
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
  );

  // ====== LAYAR BERANDA (carousel) ======
  if (screen === 'beranda') {
    return (
      <div className="app app-carousel">
        <h1 className="carousel-title">Napas Jernih AR</h1>
        <TechniqueCarousel
          activeId={selectedId}
          onActiveChange={handleActiveTechniqueChange}
          onStart={handleOpenSession}
        />
      </div>
    );
  }

  // ====== LAYAR SESI ======
  let bigText = '';
  if (stage === 'countdown' && countdown !== null) {
    bigText = String(countdown);
  } else if (stage === 'breathing') {
    switch (breath.phase) {
      case 'INHALE':
        bigText = 'Tarik napas...';
        break;
      case 'HOLD_IN':
      case 'HOLD_OUT':
        bigText = 'Tahan...';
        break;
      case 'EXHALE':
        bigText = 'Hembuskan...';
        break;
      default:
        bigText = '';
    }
  } else if (stage === 'complete') {
    bigText = 'Sesi selesai!';
  }

  const nextLabel =
    stage === 'breathing'
      ? nextPhaseLabel(
          selectedTech,
          breath.phase,
          breath.round,
          breath.totalRounds
        )
      : '';

  const todayIndex = (new Date().getDay() + 6) % 7;

  const activePhase: 'INHALE' | 'HOLD_IN' | 'EXHALE' | 'HOLD_OUT' | null =
    stage === 'breathing' &&
    (breath.phase === 'INHALE' ||
      breath.phase === 'HOLD_IN' ||
      breath.phase === 'EXHALE' ||
      breath.phase === 'HOLD_OUT')
      ? breath.phase
      : null;

  return (
    <div className="app">
      <div className="session-header">
        <button
          type="button"
          className="back-btn"
          onClick={handleBackToHome}
          aria-label="Kembali"
        >
          ← Kembali
        </button>
        <span className="session-tech-name">{selectedTech.name}</span>
        <button
          type="button"
          className="chime-btn"
          onClick={handleToggleChime}
          aria-label={chimeOn ? 'Matikan lonceng' : 'Nyalakan lonceng'}
          aria-pressed={chimeOn}
        >
          {chimeOn ? '🔔' : '🔕'}
        </button>
      </div>

      <div className="breath-panel">
        {stage === 'preparing' && !cameraError && (
          <div className="breath-big">Menyiapkan kamera...</div>
        )}

        {stage === 'preparing' && cameraError && (
          <>
            <div className="breath-big">Kamera gagal</div>
            <div className="error">{debug.error || cameraError}</div>
            <div className="breath-buttons">
              <button type="button" onClick={handleOpenSession}>
                Coba lagi
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleBackToHome}
              >
                Kembali
              </button>
            </div>
          </>
        )}

        {stage === 'waitingFace' && (
          <>
            <div className="breath-big">Mencari wajah...</div>
            {faceWaitMsg && (
              <>
                <div className="face-wait-msg">
                  Wajah belum terlihat, geser ke tengah layar
                </div>
                <div className="breath-buttons">
                  <button type="button" onClick={handleManualStart}>
                    Mulai Napas
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {stage === 'complete' && (
          <>
            <div className="breath-big">
              Sesi selesai! {selectedTech.rounds} putaran {selectedTech.name}{' '}
              tercapai.
            </div>
            <div className="breath-buttons">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleBackToHome}
              >
                Selesai
              </button>
              <button type="button" onClick={handleRepeatSession}>
                Ulangi
              </button>
            </div>
          </>
        )}

        {(stage === 'countdown' || stage === 'breathing') && (
          <>
            <div className="active-phase-row">
              {activePhase && (
                <span className="active-phase-icon">
                  <PhaseIcon
                    phase={activePhase}
                    exit={selectedTech.exit}
                    accent={selectedTech.accent}
                    animate={!reducedMotion}
                  />
                </span>
              )}
              <div className="breath-big">{bigText || 'Siap'}</div>
            </div>
            {stage === 'breathing' && (
              <>
                <div className="breath-count">
                  {Math.max(1, Math.ceil(breath.remaining))}s
                </div>
                <div className="breath-round">
                  Putaran {breath.round}/{breath.totalRounds}
                </div>
              </>
            )}
          </>
        )}

        {stage === 'breathing' && <div className="next-row">{nextLabel}</div>}

        <div className="breath-warning">Berhenti jika pusing.</div>
      </div>

      <div className="stage">
        <div className="mirror-wrap">
          <video ref={videoRef} autoPlay playsInline muted className="video" />
          <canvas ref={canvasRef} className="canvas" />
        </div>
      </div>

      {renderVisualOptions()}

      <div className="controls">
        <label className="toggle">
          <input
            type="checkbox"
            checked={showPoints}
            onChange={(e) => setShowPoints(e.target.checked)}
          />
          Tampilkan titik hidung &amp; mulut
        </label>
      </div>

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
                return (
                  <li key={s.id} className="progress-item">
                    <span className="progress-item-date">{dateStr}</span>
                    <span className="progress-item-tech">
                      {techniqueById(s.techniqueId).name}
                    </span>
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
