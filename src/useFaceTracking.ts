import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';
import type { WorkerRequest, WorkerResponse } from './vision.worker';

export interface LandmarkPoint {
  x: number;
  y: number;
}
export type LandmarkMap = Record<number, LandmarkPoint>;

export interface TrackingDebug {
  fps: number;
  detectionsPerSec: number;
  detectMs: number;
  buka: number | null;
  mouth: 'TERBUKA' | 'TERTUTUP' | 'NETRAL' | '-';
  found: boolean;
  error: string | null;
}

const SMOOTH = 0.5;

export function useFaceTracking(
  videoRef: RefObject<HTMLVideoElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>
) {
  const [debug, setDebug] = useState<TrackingDebug>({
    fps: 0,
    detectionsPerSec: 0,
    detectMs: 0,
    buka: null,
    mouth: '-',
    found: false,
    error: null,
  });

  const workerRef = useRef<Worker | null>(null);
  const runningRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const workerErrorRef = useRef<string | null>(null);
  const latestRef = useRef<{
    found: boolean;
    points: LandmarkMap | null;
    ts: number;
    ms: number;
  }>({ found: false, points: null, ts: 0, ms: 0 });

  const smoothedRef = useRef<LandmarkMap | null>(null);
  const fpsRef = useRef({ frames: 0, last: performance.now() });
  const detRef = useRef({ count: 0, last: performance.now() });
  const debugTimerRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    runningRef.current = false;
    busyRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    const v = videoRef.current;
    if (v) v.srcObject = null;

    smoothedRef.current = null;
    latestRef.current = { found: false, points: null, ts: 0, ms: 0 };

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [videoRef, canvasRef]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (
      canvas.width !== video.videoWidth ||
      canvas.height !== video.videoHeight
    ) {
      canvas.width = video.videoWidth || 1;
      canvas.height = video.videoHeight || 1;
    }
    const W = canvas.width;
    const H = canvas.height;

    ctx.clearRect(0, 0, W, H);

    const latest = latestRef.current;
    if (!latest.points || !latest.found) {
      smoothedRef.current = null;
      return;
    }

    // Haluskan semua titik
    if (!smoothedRef.current) {
      const init: LandmarkMap = {};
      for (const id of Object.keys(latest.points)) {
        const p = latest.points[Number(id)];
        init[Number(id)] = { x: p.x * W, y: p.y * H };
      }
      smoothedRef.current = init;
    } else {
      for (const id of Object.keys(latest.points)) {
        const p = latest.points[Number(id)];
        const px = p.x * W;
        const py = p.y * H;
        const prev = smoothedRef.current[Number(id)];
        if (prev) {
          prev.x += (px - prev.x) * SMOOTH;
          prev.y += (py - prev.y) * SMOOTH;
        } else {
          smoothedRef.current[Number(id)] = { x: px, y: py };
        }
      }
    }

    const s = smoothedRef.current;
    const p98 = s[98];
    const p327 = s[327];
    const p13 = s[13];
    const p14 = s[14];
    const p10 = s[10];
    const p152 = s[152];

    // Titik hidung
    if (p98 && p327) {
      ctx.fillStyle = '#00e5ff';
      for (const p of [p98, p327]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Tengah bibir
    if (p13 && p14) {
      const mx = (p13.x + p14.x) / 2;
      const my = (p13.y + p14.y) / 2;
      ctx.fillStyle = '#ff4dd2';
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pusat awan = titik 10 naik 0.25 x tinggi wajah (10 ke 152)
    if (p10 && p152) {
      const faceHeight = Math.hypot(p152.x - p10.x, p152.y - p10.y);
      let cx = p10.x;
      let cy = p10.y - 0.25 * faceHeight;
      cx = Math.max(20, Math.min(W - 20, cx));
      cy = Math.max(20, Math.min(H - 20, cy));
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
  }, [canvasRef, videoRef]);

  const updateDebug = useCallback((now: number) => {
    if (now - debugTimerRef.current < 200) return;
    debugTimerRef.current = now;

    const fpsElapsed = now - fpsRef.current.last;
    let fps = 0;
    if (fpsElapsed > 0) {
      fps = (fpsRef.current.frames * 1000) / fpsElapsed;
    }
    fpsRef.current.frames = 0;
    fpsRef.current.last = now;

    const detElapsed = now - detRef.current.last;
    let detPerSec = 0;
    if (detElapsed >= 1000) {
      detPerSec = (detRef.current.count * 1000) / detElapsed;
      detRef.current.count = 0;
      detRef.current.last = now;
    } else if (detElapsed > 0) {
      detPerSec = (detRef.current.count * 1000) / detElapsed;
    }

    const s = smoothedRef.current;
    let buka: number | null = null;
    let mouth: TrackingDebug['mouth'] = '-';
    if (s && s[13] && s[14] && s[61] && s[291]) {
      const lipGap = Math.hypot(s[13].x - s[14].x, s[13].y - s[14].y);
      const mouthW = Math.hypot(s[61].x - s[291].x, s[61].y - s[291].y);
      if (mouthW > 0) {
        buka = lipGap / mouthW;
        if (buka > 0.12) mouth = 'TERBUKA';
        else if (buka < 0.08) mouth = 'TERTUTUP';
        else mouth = 'NETRAL';
      }
    }

    setDebug({
      fps: Math.round(fps),
      detectionsPerSec: Math.round(detPerSec),
      detectMs: Math.round(latestRef.current.ms),
      buka,
      mouth,
      found: latestRef.current.found,
      error: workerErrorRef.current,
    });
  }, []);

  const loop = useCallback(() => {
    if (!runningRef.current) return;
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }

    fpsRef.current.frames++;

    // Satu frame diproses pada satu waktu
    if (!busyRef.current && workerRef.current) {
      busyRef.current = true;
      createImageBitmap(video)
        .then((bitmap) => {
          if (!runningRef.current || !workerRef.current) {
            bitmap.close();
            busyRef.current = false;
            return;
          }
          const req: WorkerRequest = {
            type: 'frame',
            bitmap,
            ts: performance.now(),
          };
          workerRef.current.postMessage(req, [bitmap]);
        })
        .catch(() => {
          busyRef.current = false;
        });
    }

    draw();
    updateDebug(performance.now());
    rafRef.current = requestAnimationFrame(loop);
  }, [videoRef, draw, updateDebug]);

  const startCamera = useCallback(async () => {
    workerErrorRef.current = null;
    setDebug((d) => ({ ...d, error: null }));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('Elemen video tidak ditemukan');
      video.srcObject = stream;
      await video.play();

      if (!workerRef.current) {
        const worker = new Worker(new URL('./vision.worker.ts', import.meta.url), {
          type: 'module',
        });
        workerRef.current = worker;
        worker.onerror = (err) => {
          const msg = err.message || 'Error pada Web Worker pelacakan wajah.';
          workerErrorRef.current = msg;
          busyRef.current = false;
          setDebug((d) => ({ ...d, error: msg }));
        };
        worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
          const msg = ev.data;
          if (msg.type === 'ready') {
            workerErrorRef.current = null;
            return;
          }
          if (msg.type === 'error') {
            workerErrorRef.current = msg.message;
            busyRef.current = false;
            setDebug((d) => ({ ...d, error: msg.message }));
            return;
          }
          if (msg.type === 'result') {
            latestRef.current = {
              found: msg.found,
              points: msg.points
                ? Object.fromEntries(msg.points.map((p) => [p.id, { x: p.x, y: p.y }]))
                : null,
              ts: msg.ts,
              ms: msg.ms,
            };
            if (msg.found) detRef.current.count++;
            busyRef.current = false;
          }
        };
      }

      runningRef.current = true;
      busyRef.current = false;
      fpsRef.current = { frames: 0, last: performance.now() };
      detRef.current = { count: 0, last: performance.now() };
      debugTimerRef.current = 0;
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      const e = err as Error;
      let msg = 'Gagal memulai kamera.';
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        msg = 'Izin kamera ditolak. Mohon izinkan akses kamera.';
      } else if (e.name === 'NotFoundError') {
        msg = 'Kamera tidak ditemukan.';
      } else if (e.message) {
        msg = `Error: ${e.message}`;
      }
      workerErrorRef.current = msg;
      setDebug((d) => ({ ...d, error: msg }));
      stopCamera();
    }
  }, [videoRef, loop, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [stopCamera]);

  return { debug, startCamera, stopCamera };
}
