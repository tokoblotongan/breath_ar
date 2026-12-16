import { useRef, useState, useCallback } from 'react';
import { useFaceTracking } from './useFaceTracking';

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraOn, setCameraOn] = useState(false);

  const { debug, startCamera, stopCamera } = useFaceTracking(videoRef, canvasRef);

  const handleStart = useCallback(async () => {
    setCameraOn(true);
    await startCamera();
  }, [startCamera]);

  const handleStop = useCallback(() => {
    setCameraOn(false);
    stopCamera();
  }, [stopCamera]);

  return (
    <div className="app">
      <h1>Napas Jernih AR — Uji Kamera</h1>

      <div className="controls">
        {!cameraOn ? (
          <button onClick={handleStart}>Mulai Kamera</button>
        ) : (
          <button onClick={handleStop}>Hentikan Kamera</button>
        )}
      </div>

      <div className="stage">
        <div className="mirror-wrap">
          <video ref={videoRef} autoPlay playsInline muted className="video" />
          <canvas ref={canvasRef} className="canvas" />
        </div>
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
