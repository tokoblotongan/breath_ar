import { useRef, useState, useCallback } from 'react';
import { useBreathTimer } from './useBreathTimer';
import { useFaceTracking } from './useFaceTracking';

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

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [showPoints, setShowPoints] = useState(false);

  const { state: breath, timerRef, start: startBreath, stop: stopBreath } = useBreathTimer();

  const { debug, startCamera, stopCamera, clearSmoke } = useFaceTracking(
    videoRef,
    canvasRef,
    timerRef,
    showPoints,
    stopBreath
  );

  const handleStartCamera = useCallback(async () => {
    setCameraStarting(true);
    const ok = await startCamera();
    setCameraStarting(false);
    setCameraOn(ok);
  }, [startCamera]);

  const handleStopCamera = useCallback(() => {
    setCameraOn(false);
    stopCamera();
  }, [stopCamera]);

  const handleStartBreath = useCallback(() => {
    if (!cameraOn) return;
    startBreath();
  }, [cameraOn, startBreath]);

  const handleStopBreath = useCallback(() => {
    stopBreath();
    clearSmoke();
  }, [stopBreath, clearSmoke]);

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

      <div className="breath-hud">
        <div className="breath-phase">{phaseLabel(breath.phase)}</div>
        <div className="breath-meta">
          <span className="breath-countdown">
            {breath.running ? breath.sisa : '-'}
          </span>
          <span className="breath-round">
            Putaran {breath.running ? breath.putaran : 0}/{breath.totalPutaran}
          </span>
        </div>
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
