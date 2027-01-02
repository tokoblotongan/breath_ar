import { useRef, useState, useCallback, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { Chime } from './chime';
import InfoSheet from './InfoSheet';
import PetunjukAliran, { petunjukSudahDilihat, tandaiPetunjukDilihat } from './PetunjukAliran';
import ReminderButton from './ReminderButton';
import { changeLang, lang, t, tx } from './locales';
import { canUse, setPro, usePro, useSlideFx, saveSlideFx } from './pro';
import {
  clearSessions,
  dayOf,
  exportJSON,
  getStats,
  saveSession,
  type ProgressStats,
  type SessionRecord,
} from './progress';
import StyleColorPanel from './StyleColorPanel';
import TechniqueCarousel from './TechniqueCarousel';
import {
  exitLabel,
  SMOKE_THEMES,
  TECHNIQUES,
  techniqueById,
  type SmokeTheme,
  type Technique,
} from './techniques';
import UnlockSheet from './UnlockSheet';
import { useFaceTracking, type VisualStyle, type SmokeFx, type SmokeFlow } from './useFaceTracking';
import { useTechniqueTimer, type BreathPhase } from './useTechniqueTimer';
import WeekRow from './WeekRow';

const MIN_DURATION_SEC = 20;
const PRO_STORAGE_LAST = 'napas_last_technique';
const SMOKE_FX_KEY = 'nj.smokeFx';
const GLASS_KEY = 'nj.glass';

function loadGlass(): number {
  try {
    const raw = localStorage.getItem(GLASS_KEY);
    const v = raw === null ? NaN : Number(raw);
    if (v >= 0 && v <= 1) return v;
  } catch {
    // abaikan
  }
  return 0.55;
}
const SMOKE_FLOW_KEY = 'nj.smokeFlow';

function loadSmokeFlow(): SmokeFlow {
  try {
    const v = localStorage.getItem(SMOKE_FLOW_KEY);
    if (v === 'slide' || v === 'dada') return v;
  } catch {
    // abaikan
  }
  return 'siklus';
}

type Screen = 'beranda' | 'sesi';
type SessionStage =
  | 'preparing'
  | 'waitingFace'
  | 'countdown'
  | 'breathing'
  | 'complete';

function isDebugQuery(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('debug') === '1';
  } catch {
    return false;
  }
}

function loadLastTechniqueId(): string {
  try {
    const raw = localStorage.getItem(PRO_STORAGE_LAST);
    if (raw && TECHNIQUES.some((t) => t.id === raw)) return raw;
  } catch {
    // abaikan
  }
  return TECHNIQUES[0].id;
}

function saveLastTechniqueId(id: string): void {
  try {
    localStorage.setItem(PRO_STORAGE_LAST, id);
  } catch {
    // abaikan
  }
}

function loadSmokeFx(): SmokeFx {
  try {
    const raw = localStorage.getItem(SMOKE_FX_KEY);
    if (raw === 'halus' || raw === 'standar') return raw;
  } catch {
    // abaikan
  }
  return 'standar';
}

function saveSmokeFx(fx: SmokeFx): void {
  try {
    localStorage.setItem(SMOKE_FX_KEY, fx);
  } catch {
    // abaikan
  }
}

/** Helper penguji ?pro=1 / ?pro=0 — hanya jika ?debug=1 atau DEV. */
function applyProQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const p = new URLSearchParams(window.location.search);
    const proParam = p.get('pro');
    if (proParam === null) return;
    const debug = p.get('debug') === '1';
    const dev = !!import.meta.env.DEV;
    if (!debug && !dev) return;
    if (proParam === '1') setPro(true);
    else if (proParam === '0') setPro(false);
  } catch {
    // abaikan
  }
}

/** Helper penguji ?slidefx=asap|pita — hanya jika ?debug=1. */
function applySlideFxQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const p = new URLSearchParams(window.location.search);
    const debug = p.get('debug') === '1';
    if (!debug) return;
    const val = p.get('slidefx');
    if (val === 'asap' || val === 'pita') {
      saveSlideFx(val);
    }
    // nilai tidak valid diabaikan
  } catch {
    // abaikan
  }
}

applyProQueryParam();
applySlideFxQueryParam();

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
  if (p === 'INHALE') return tx('Tarik', 'In');
  if (p === 'HOLD_IN') return tx('Tahan', 'Hold');
  if (p === 'EXHALE') return tx('Hembus', 'Out');
  if (p === 'HOLD_OUT') return tx('Tahan', 'Hold');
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
    return `${tx('Berikutnya', 'Next')}: ${phaseName(nx.phase)} ${nx.dur} ${tx('dtk', 'sec')}${
      nx.phase === 'EXHALE' ? ` (${exitLabel(tech.exit)})` : ''
    }`;
  }
  if (round >= totalRounds) {
    return tx('Berikutnya: Selesai', 'Next: Done');
  }
  const first = steps[0];
  return `${tx('Berikutnya', 'Next')}: ${phaseName(first.phase)} ${first.dur} ${tx('dtk', 'sec')}`;
}

function phaseBigText(p: BreathPhase): string {
  if (p === 'INHALE') return tx('Tarik napas…', 'Breathe in…');
  if (p === 'HOLD_IN' || p === 'HOLD_OUT') return tx('Tahan…', 'Hold…');
  if (p === 'EXHALE') return tx('Hembuskan…', 'Breathe out…');
  return '';
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 9v6h4l5 4V5L8 9H4z" />
      {muted ? (
        <>
          <path d="M16 9l5 6" />
          <path d="M21 9l-5 6" />
        </>
      ) : (
        <>
          <path d="M16 8.5a5 5 0 0 1 0 7" />
          <path d="M19 6a9 9 0 0 1 0 12" />
        </>
      )}
    </svg>
  );
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chimeRef = useRef<Chime | null>(null);
  if (!chimeRef.current) chimeRef.current = new Chime();

  const pro = usePro();
  const [slideFx, setSlideFx] = useSlideFx();

  const [screen, setScreen] = useState<Screen>('beranda');
  const [selectedId, setSelectedId] = useState<string>(() => {
    const saved = loadLastTechniqueId();
    return canUse(saved) ? saved : TECHNIQUES[0].id;
  });
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [infoId, setInfoId] = useState<string | null>(null);

  const [style, setStyle] = useState<VisualStyle>('asap');
  const [theme, setTheme] = useState<SmokeTheme>(SMOKE_THEMES[0]);
  const [glass, setGlass] = useState(loadGlass);
  const [smokeFx, setSmokeFx] = useState<SmokeFx>(() => loadSmokeFx());
  const [smokeFlow, setSmokeFlow] = useState<SmokeFlow>(() => loadSmokeFlow());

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
  const debugModeRef = useRef(isDebugQuery());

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
    selectedTech.accent,
    smokeFx,
    stopBreathTimer,
    debugModeRef.current ? smokeFlow : 'siklus',
    selectedTech.durations,
    glass,
    selectedTech.id === 'perut'
  );

  // Petunjuk hidung/mulut: sampai pengguna pernah melewati satu putaran
  const [petunjukLama] = useState(petunjukSudahDilihat);
  useEffect(() => {
    if (breath.running && breath.round >= 2) tandaiPetunjukDilihat();
  }, [breath.running, breath.round]);

  // Sentuh layar kamera: sembunyikan / tampilkan tulisan
  const [hudHidden, setHudHidden] = useState(false);
  useEffect(() => {
    if (stage !== 'breathing') setHudHidden(false);
  }, [stage]);

  clearSmokeRef.current = clearSmoke;
  triggerStarsRef.current = triggerStars;
  clearStarsRef.current = clearStars;

  useEffect(() => {
    if (breath.running) {
      currentRoundRef.current = breath.round;
    }
  }, [breath.running, breath.round]);

  useEffect(() => {
    document.body.style.backgroundColor = selectedTech.bg;
    return () => {
      document.body.style.backgroundColor = '';
    };
  }, [screen, selectedTech.bg]);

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

  useEffect(() => {
    if (stage === 'waitingFace' && debug.found) {
      beginCountdown();
    }
  }, [stage, debug.found, beginCountdown]);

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

  const handleActiveTechniqueChange = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  useEffect(() => {
    return () => {
      clearCountdown();
    };
  }, [clearCountdown]);

  const handleStartSession = useCallback(
    async (techniqueId?: string) => {
      const idToUse = techniqueId ?? selectedId;
      if (!canUse(idToUse)) {
        setUnlockOpen(true);
        return;
      }
      setSelectedId(idToUse);
      saveLastTechniqueId(idToUse);
      chimeRef.current?.unlock();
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
          tx('Kamera gagal dimulai. Periksa izin kamera lalu coba lagi.', 'Could not start the camera. Check camera permission and try again.')
        );
      }
    },
    [selectedId, clearCountdown, startCamera]
  );

  const handleLockedStart = useCallback(
    (techniqueId: string) => {
      setSelectedId(techniqueId);
      if (!canUse(techniqueId)) {
        setUnlockOpen(true);
        return;
      }
      void handleStartSession(techniqueId);
    },
    [handleStartSession]
  );

  const handleOpenInfo = useCallback((techniqueId: string) => {
    setInfoId(techniqueId);
  }, []);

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
    if (!canUse(selectedTechRef.current.id)) {
      setUnlockOpen(true);
      return;
    }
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

  const handleSmokeFxChange = useCallback((fx: SmokeFx) => {
    setSmokeFx(fx);
    saveSmokeFx(fx);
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

  if (screen === 'beranda') {
    return (
      <div className="app app-carousel">
        <h1 className="carousel-title">Napas Jernih</h1>
        <p className="semboyan">
          {tx('Lihat aliran napasmu, lewat hidung atau mulut.', 'See your breath flow, through your nose or mouth.')}
        </p>
        <ReminderButton />
        <button
          type="button"
          className="lang-btn"
          onClick={() => changeLang(lang === 'id' ? 'en' : 'id')}
          aria-label={tx('Ganti ke bahasa Inggris', 'Switch to Indonesian')}
        >
          {lang === 'id' ? 'EN' : 'ID'}
        </button>
        <TechniqueCarousel
          activeId={selectedId}
          onActiveChange={handleActiveTechniqueChange}
          onStart={(id) => void handleStartSession(id)}
          onLockedStart={handleLockedStart}
          onInfo={handleOpenInfo}
        />
        {debugModeRef.current && (
          <div className="debug-row carousel-debug-row">
            <span className="debug-label">{t('debug.slideFx')}:</span>
            <div
              className="segmented"
              role="radiogroup"
              aria-label={t('debug.slideFx')}
            >
              <button
                type="button"
                role="radio"
                aria-checked={slideFx === 'pita'}
                className={'seg-btn' + (slideFx === 'pita' ? ' seg-active' : '')}
                onClick={() => setSlideFx('pita')}
              >
                {t('debug.slidePita')}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={slideFx === 'asap'}
                className={'seg-btn' + (slideFx === 'asap' ? ' seg-active' : '')}
                onClick={() => setSlideFx('asap')}
              >
                {t('debug.slideAsap')}
              </button>
            </div>
          </div>
        )}
        <p className="catatan-privasi">
          {tx(
            'Gambar kamera diolah di perangkat Anda. Dengan memulai sesi, Anda menyetujui',
            'Camera images are processed on your device. By starting a session you accept the'
          )}{' '}
          <a href={tx('/privasi.html', '/privasi.html#en')}>{tx('Kebijakan Privasi', 'Privacy Policy')}</a>.
        </p>
        <UnlockSheet open={unlockOpen} onClose={() => setUnlockOpen(false)} />
        <InfoSheet
          open={infoId !== null}
          technique={infoId ? techniqueById(infoId) : null}
          onClose={() => setInfoId(null)}
        />
      </div>
    );
  }

  const themeVars = {
    '--bg': selectedTech.bg,
    '--accent': selectedTech.accent,
    '--card': '#FFFFFF',
    '--text': '#1F3A5F',
    '--text2': '#5B6B85',
  } as CSSProperties;

  const bigPhaseText =
    stage === 'breathing' ? phaseBigText(breath.phase) : '';

  const subExitText =
    stage === 'breathing' &&
    breath.phase === 'EXHALE' &&
    selectedTech.exit !== 'any'
      ? `${tx('lewat', 'through')} ${exitLabel(selectedTech.exit)}`
      : '';

  const teksPerut =
    stage !== 'breathing' || selectedTech.id !== 'perut'
      ? ''
      : breath.phase === 'INHALE'
      ? tx('rasakan perut mengembang', 'feel your belly rise')
      : breath.phase === 'EXHALE'
      ? tx('rasakan perut mengempis', 'feel your belly fall')
      : tx('arahkan ke perut, santai saja', 'guide it to your belly, gently');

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

  const countdownNumber =
    stage === 'countdown' && countdown !== null
      ? countdown
      : stage === 'breathing'
      ? Math.max(1, Math.ceil(breath.remaining))
      : null;

  return (
    <div className="session-screen" style={themeVars}>
      <div className="session-header">
        <button
          type="button"
          className="back-btn"
          onClick={handleBackToHome}
          aria-label={tx('Kembali', 'Back')}
        >
          ← {tx('Kembali', 'Back')}
        </button>
        <span className="session-tech-name">{selectedTech.name}</span>
      </div>

      <div
        className={'stage' + (hudHidden ? ' stage-bersih' : '')}
        onClick={(e) => {
          if (stage !== 'breathing') return;
          if ((e.target as HTMLElement).closest('button')) return;
          setHudHidden((v) => !v);
        }}
      >
        <div className="mirror">
          <video ref={videoRef} autoPlay playsInline muted className="video" />
          <canvas ref={canvasRef} className="canvas" />
        </div>

        <div className="hud">
          <div className="hud-top">
            <div className="hud-top-gradient" />
            <button
              type="button"
              className="hud-mute-btn"
              aria-pressed={!chimeOn}
              aria-label={chimeOn ? t('chime.on') : t('chime.off')}
              onClick={handleToggleChime}
            >
              <SpeakerIcon muted={!chimeOn} />
            </button>
            {stage === 'preparing' && !cameraError && (
              <div className="hud-facewait">{tx('Menyiapkan kamera…', 'Preparing camera…')}</div>
            )}
            {stage === 'waitingFace' && !faceWaitMsg && (
              <div className="hud-facewait">{tx('Menyiapkan kamera…', 'Preparing camera…')}</div>
            )}
            {stage === 'waitingFace' && faceWaitMsg && (
              <div className="hud-facewait-msg">
                {tx('Wajah belum terlihat, geser ke tengah layar', 'Face not visible, move to the centre of the screen')}
              </div>
            )}
            {stage === 'preparing' && cameraError && (
              <div className="hud-facewait-msg">{tx('Kamera gagal dimulai', 'Camera failed to start')}</div>
            )}
            {(stage === 'countdown' || stage === 'breathing') && (
              <div className="hud-top-inner" aria-live="polite">
                <div className="hud-phase">{bigPhaseText || tx('Siap', 'Ready')}</div>
                {stage === 'breathing' && (teksPerut || subExitText) && (
                  <div className="hud-sub">{teksPerut || subExitText}</div>
                )}
                {countdownNumber !== null && (
                  <div className="hud-count">{countdownNumber}</div>
                )}
              </div>
            )}
            {stage === 'complete' && (
              <div className="hud-top-inner">
                <div className="hud-phase">{tx('Sesi selesai!', 'Session complete!')}</div>
              </div>
            )}
          </div>

          <div className="hud-bottom">
            {!petunjukLama &&
              selectedTech.exit === 'any' &&
              (stage === 'countdown' || (stage === 'breathing' && breath.round === 1)) && <PetunjukAliran />}
            {stage === 'breathing' && (
              <div className="hud-round-next">
                {tx('Putaran', 'Round')} {breath.round}/{breath.totalRounds} · {nextLabel}
              </div>
            )}
            {stage === 'countdown' && (
              <div className="hud-round-next">
                {tx('Sentuh layar untuk menyembunyikan tulisan', 'Tap the screen to hide the text')}
              </div>
            )}
            {style === 'awan' && (stage === 'countdown' || stage === 'breathing') && (
              <label className="hud-glass" onClick={(e) => e.stopPropagation()}>
                <span>{tx('Samar', 'Faint')}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(glass * 100)}
                  aria-label={tx('Ketajaman kaca', 'Glass strength')}
                  onChange={(e) => {
                    const v = Number(e.target.value) / 100;
                    setGlass(v);
                    try {
                      localStorage.setItem(GLASS_KEY, String(v));
                    } catch {
                      // abaikan
                    }
                  }}
                />
                <span>{tx('Tajam', 'Sharp')}</span>
              </label>
            )}
            <div className="hud-warning">{tx('Berhenti jika pusing.', 'Stop if you feel dizzy.')}</div>
          </div>
        </div>
      </div>

      {stage === 'preparing' && cameraError && (
        <div className="session-card">
          <div className="error-box">{debug.error || cameraError}</div>
          <div className="row-buttons">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handleStartSession(selectedId)}
            >
              {tx('Coba lagi', 'Try again')}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleBackToHome}
            >
              {tx('Kembali', 'Back')}
            </button>
          </div>
        </div>
      )}

      {stage === 'waitingFace' && faceWaitMsg && (
        <div className="session-card">
          <div className="face-wait-msg">
            {tx('Wajah belum terlihat, geser ke tengah layar', 'Face not visible, move to the centre of the screen')}
          </div>
          <div className="row-buttons">
            <button
              type="button"
              className="btn-primary"
              onClick={handleManualStart}
            >
              {tx('Mulai Napas', 'Start Breathing')}
            </button>
          </div>
        </div>
      )}

      {stage === 'complete' && (
        <div className="session-card">
          <div className="phase-big">
            {tx('Sesi selesai!', 'Session complete!')} {selectedTech.rounds} {tx('putaran', 'rounds of')}{' '}
            {selectedTech.name} {tx('tercapai.', 'done.')}
          </div>
          <div className="row-buttons">
            <button
              type="button"
              className="btn-primary"
              onClick={handleBackToHome}
            >
              {tx('Selesai', 'Done')}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleRepeatSession}
            >
              {tx('Ulangi', 'Repeat')}
            </button>
          </div>
        </div>
      )}

      {selectedTech.id !== 'perut' && <StyleColorPanel
        smokeStyle={style}
        onSmokeStyleChange={setStyle}
        smokeTheme={theme.id}
        onSmokeThemeChange={(id) => {
          const found = SMOKE_THEMES.find((item) => item.id === id);
          if (found) setTheme(found);
        }}
        smokeFx={smokeFx}
        onSmokeFxChange={handleSmokeFxChange}
        smokeFlow={smokeFlow}
        onSmokeFlowChange={
          debugModeRef.current
            ? (f: SmokeFlow) => {
                setSmokeFlow(f);
                try {
                  localStorage.setItem(SMOKE_FLOW_KEY, f);
                } catch {
                  // abaikan
                }
              }
            : undefined
        }
      />}

      {debugModeRef.current && (
        <div className="session-card">
          <label className="toggle-line">
            <input
              type="checkbox"
              checked={showPoints}
              onChange={(e) => setShowPoints(e.target.checked)}
            />
            Tampilkan titik hidung &amp; mulut
          </label>
        </div>
      )}

      <div className="progress-chip-row">
        <button
          type="button"
          className={'progress-chip' + (progressOpen ? ' chip-active' : '')}
          onClick={handleToggleProgress}
          aria-expanded={progressOpen}
        >
          {tx('Progres', 'Progress')} {progressOpen ? '▴' : '▾'}
        </button>
      </div>

      {progressOpen && stats && (
        <div className="session-card progress-panel">
          <WeekRow week={stats.week} todayIndex={todayIndex} />
          <div className="progress-numbers">
            <div className="progress-num">
              <div className="progress-num-val">{stats.sessionsToday}</div>
              <div className="progress-num-label">{tx('Sesi Hari Ini', 'Sessions Today')}</div>
            </div>
            <div className="progress-num">
              <div className="progress-num-val">{stats.streak}</div>
              <div className="progress-num-label">{tx('Beruntun', 'Day Streak')}</div>
            </div>
            <div className="progress-num">
              <div className="progress-num-val">{stats.totalMinutes}</div>
              <div className="progress-num-label">{tx('Total Menit', 'Total Minutes')}</div>
            </div>
          </div>
          <div className="progress-list-title">{tx('10 Sesi Terakhir', 'Last 10 Sessions')}</div>
          {stats.sessions.length === 0 ? (
            <div className="progress-empty">{tx('Belum ada sesi.', 'No sessions yet.')}</div>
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
                {tx('Hapus semua riwayat sesi? Tindakan ini tidak bisa dibatalkan.', 'Delete all session history? This cannot be undone.')}
              </span>
              <div className="progress-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setConfirmClear(false)}
                >
                  {tx('Batal', 'Cancel')}
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={handleConfirmClear}
                >
                  {tx('Ya, hapus', 'Yes, delete')}
                </button>
              </div>
            </div>
          ) : (
            <div className="progress-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={handleExport}
              >
                {tx('Ekspor riwayat', 'Export history')}
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => setConfirmClear(true)}
              >
                {tx('Hapus riwayat', 'Delete history')}
              </button>
            </div>
          )}
        </div>
      )}

      {debugModeRef.current && (
        <div className="session-card debug-card">
          <label className="toggle-line">
            <input
              type="checkbox"
              checked={pro}
              onChange={(e) => setPro(e.target.checked)}
            />
            Pro: {pro ? 'ON' : 'OFF'}
          </label>
          <div className="debug-row">
            <span className="debug-label">{t('debug.slideFx')}:</span>
            <div className="segmented" role="radiogroup" aria-label={t('debug.slideFx')}>
              <button
                type="button"
                role="radio"
                aria-checked={slideFx === 'pita'}
                className={'seg-btn' + (slideFx === 'pita' ? ' seg-active' : '')}
                onClick={() => setSlideFx('pita')}
              >
                {t('debug.slidePita')}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={slideFx === 'asap'}
                className={'seg-btn' + (slideFx === 'asap' ? ' seg-active' : '')}
                onClick={() => setSlideFx('asap')}
              >
                {t('debug.slideAsap')}
              </button>
            </div>
          </div>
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
          {debug.error && <div className="error-box">{debug.error}</div>}
        </div>
      )}

      <UnlockSheet open={unlockOpen} onClose={() => setUnlockOpen(false)} />
    </div>
  );
}
