import { useRef, useState, useCallback, useEffect } from 'react';
import { Chime } from './chime';
import { MOODS, type Mood } from './cloudCrown';
import {
  SMOKE_THEMES,
  TECHNIQUES,
  type SmokeTheme,
  type Technique,
} from './techniques';
import { useBreathTimer } from './useBreathTimer';
import { useFaceTracking, type VisualStyle } from './useFaceTracking';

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

  const [technique, setTechnique] = useState<Technique>(TECHNIQUES[0]);
  const [style, setStyle] = useState<VisualStyle>('asap');
  const [theme, setTheme] = useState<SmokeTheme>(SMOKE_THEMES[0]);
  const [mood, setMood] = useState<Mood>('cerah');

  const techniqueRef = useRef(technique);
  techniqueRef.current = technique;
  const lastPhaseRef = useRef<string>('IDLE');
  const clearSmokeRef = useRef<() => void>(() => {});
  const triggerStarsRef = useRef<() => void>(() => {});
  const clearStarsRef = useRef<() => void>(() => {});

  const handleSessionFinish = useCallback(() => {
    const t = techniqueRef.current;
    lastPhaseRef.current = 'IDLE';
    setCompletedInfo({
      name: t.name,
      pattern: formatPattern(t),
      rounds: t.rounds,
    });
    chimeRef.current?.done();
    clearSmokeRef.current();
    triggerStarsRef.current();
  }, []);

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
    setCameraOn(false);
    setCompletedInfo(null);
    lastPhaseRef.current = 'IDLE';
    stopCamera();
    clearStars();
  }, [stopCamera, clearStars]);

  const handleStartBreath = useCallback(() => {
    if (!cameraOn) return;
    chimeRef.current?.unlock();
    setCompletedInfo(null);
    clearStars();
    lastPhaseRef.current = 'IDLE';
    startBreath();
  }, [cameraOn, clearStars, startBreath]);

  const handleStopBreath = useCallback(() => {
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

  const handleTechniqueChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      if (breath.running) return;
      const found = TECHNIQUES.find((item) => item.id === e.target.value);
      if (found) setTechnique(found);
    },
    [breath.running]
  );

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
                onClick={handleStopBreath}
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
