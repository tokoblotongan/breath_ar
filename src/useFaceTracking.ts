import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';
import { BreathSmoke, type BreathInput } from './breathSmoke';
import { gambarPanahPerut } from './panahPerut';
import { BreathSmokeSoft } from './breathSmokeSoft';
import { BreathSmokeFlow } from './breathSmokeFlow';
import { BreathPulse } from './breathPulse';
import { tx } from './locales';
import type { Durations } from './techniques';
import { StarBurst } from './stars';
import type { BreathTimerRefData } from './useBreathTimer';
import type { WorkerRequest, WorkerResponse } from './vision.worker';

export type VisualStyle = 'asap' | 'awan';
export type SmokeFx = 'standar' | 'halus';
export type SmokeFlow = 'siklus' | 'slide' | 'dada';
export type FaceData = NonNullable<BreathInput['face']>;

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
  canvasRef: RefObject<HTMLCanvasElement | null>,
  breathRef: RefObject<BreathTimerRefData>,
  showPoints: boolean,
  style: VisualStyle,
  themeColors: string[],
  accent: string,
  smokeFx: SmokeFx,
  onStopTimer?: () => void,
  smokeFlow: SmokeFlow = 'siklus',
  cycle?: Durations,
  glass = 0.55,
  panahPerut = false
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

  const smokeRef = useRef<BreathSmoke | null>(null);
  const pulseRef = useRef<BreathPulse | null>(null);
  const starsRef = useRef<StarBurst | null>(null);
  const lastFaceRef = useRef<FaceData | null>(null);

  const styleRef = useRef<VisualStyle>(style);
  styleRef.current = style;

  const themeColorsRef = useRef<string[]>(themeColors);
  themeColorsRef.current = themeColors;

  const accentRef = useRef(accent);
  accentRef.current = accent;

  const glassRef = useRef(glass);
  glassRef.current = glass;

  const cycleRef = useRef(cycle);
  cycleRef.current = cycle;

  const smokeFxRef = useRef<SmokeFx>(smokeFx);
  smokeFxRef.current = smokeFx;

  const smokeFlowRef = useRef<SmokeFlow>(smokeFlow);
  smokeFlowRef.current = smokeFlow;

  const mouthOpenRef = useRef(false);
  const panahRef = useRef(panahPerut);
  panahRef.current = panahPerut;
  const showPointsRef = useRef(showPoints);
  showPointsRef.current = showPoints;

  const onStopTimerRef = useRef(onStopTimer);
  onStopTimerRef.current = onStopTimer;

  const workerRef = useRef<Worker | null>(null);
  const runningRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const workerErrorRef = useRef<string | null>(null);
  const lastRafTsRef = useRef<number | null>(null);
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

  const getSmoke = useCallback(() => {
    if (!smokeRef.current) {
      const isAwan = styleRef.current === 'awan' && !panahRef.current;
      const colors = isAwan ? [accentRef.current, '#ffffff'] : themeColorsRef.current;
      const soft = smokeFxRef.current === 'halus';
      // Alur alternatif hanya berlaku untuk gaya Asap.
      // Napas Perut selalu: masuk hidung, keluar hidung, tanpa kumpulan di atas kepala
      const flow = panahRef.current ? 'slide' : isAwan ? 'siklus' : smokeFlowRef.current;
      const smoke: BreathSmoke =
        flow !== 'siklus'
          ? new BreathSmokeFlow(flow, soft, colors)
          : soft
          ? new BreathSmokeSoft(colors)
          : new BreathSmoke(colors);
      smoke.hidePool = isAwan;
      smokeRef.current = smoke;
    }
    return smokeRef.current;
  }, []);

  const getPulse = useCallback(() => {
    if (!pulseRef.current) {
      pulseRef.current = new BreathPulse(accentRef.current);
    }
    return pulseRef.current;
  }, []);

  useEffect(() => {
    const smoke = smokeRef.current;
    const pulse = pulseRef.current;
    if (style === 'awan') {
      if (smoke) {
        smoke.hidePool = true;
        smoke.setTheme([accent, '#ffffff']);
      }
      pulse?.setAccent(accent);
    } else {
      if (smoke) {
        smoke.hidePool = false;
        smoke.setTheme(themeColors);
      }
    }
  }, [style, themeColors, accent]);

  // Saat smokeFx berubah: clear instance lama, lalu buat baru dengan tema & hidePool aktif
  useEffect(() => {
    if (smokeRef.current) {
      smokeRef.current.clear();
      smokeRef.current = null;
    }
    // dibuat ulang lazily oleh getSmoke() pada frame berikutnya
  }, [smokeFx, smokeFlow, panahPerut]);

  // Alur B/C hanya untuk gaya Asap: buat ulang bila gaya diganti saat alur itu aktif
  useEffect(() => {
    if (smokeFlowRef.current !== 'siklus') {
      smokeRef.current?.clear();
      smokeRef.current = null;
    }
  }, [style]);

  const getStars = useCallback(() => {
    if (!starsRef.current) {
      starsRef.current = new StarBurst();
    }
    return starsRef.current;
  }, []);

  const clearSmoke = useCallback(() => {
    smokeRef.current?.clear();
  }, []);

  const triggerStars = useCallback(() => {
    const face = lastFaceRef.current;
    if (!face) return;
    getStars().start(face);
  }, [getStars]);

  const clearStars = useCallback(() => {
    starsRef.current?.clear();
  }, []);

  const stopCamera = useCallback(() => {
    runningRef.current = false;
    busyRef.current = false;
    lastRafTsRef.current = null;
    mouthOpenRef.current = false;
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
    setDebug((d) =>
      d.found || d.buka !== null || d.mouth !== '-'
        ? { ...d, found: false, buka: null, mouth: '-' }
        : d
    );

    onStopTimerRef.current?.();
    smokeRef.current?.clear();
    starsRef.current?.clear();
    lastFaceRef.current = null;
    pulseRef.current?.reset();

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [videoRef, canvasRef]);

  const draw = useCallback(
    (dtDetik: number) => {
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
      } else {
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
      }

      const s = smoothedRef.current;
      let face: BreathInput['face'] = null;

      if (s) {
        const p10 = s[10];
        const p152 = s[152];
        const p234 = s[234];
        const p454 = s[454];
        const p98 = s[98];
        const p327 = s[327];
        const p13 = s[13];
        const p14 = s[14];
        const p61 = s[61];
        const p291 = s[291];

        if (p13 && p14 && p61 && p291) {
          const lipGap = Math.hypot(p13.x - p14.x, p13.y - p14.y);
          const mouthW = Math.hypot(p61.x - p291.x, p61.y - p291.y);
          if (mouthW > 0) {
            const buka = lipGap / mouthW;
            if (buka > 0.12) mouthOpenRef.current = true;
            else if (buka < 0.08) mouthOpenRef.current = false;
          }
        }

        if (p10 && p152 && p234 && p454 && p98 && p327 && p13 && p14) {
          const dist10_152 = Math.hypot(p152.x - p10.x, p152.y - p10.y);
          face = {
            crown: {
              x: p10.x,
              y: Math.max(14, p10.y - 0.25 * dist10_152),
            },
            noseL: { x: p98.x, y: p98.y },
            noseR: { x: p327.x, y: p327.y },
            mouth: {
              x: (p13.x + p14.x) / 2,
              y: (p13.y + p14.y) / 2,
            },
            chin: { x: p152.x, y: p152.y },
            width: Math.hypot(p454.x - p234.x, p454.y - p234.y),
          };
        }
      }

      lastFaceRef.current = face;

      const { phase, phaseSec, exit } = breathRef.current;
      const input: BreathInput = {
        phase,
        phaseSec,
        face,
        mouthOpen: mouthOpenRef.current,
        exit,
      };

      const smoke = getSmoke();
      if (panahRef.current) {
        // Bergantian: aliran udara hanya saat tarik dan hembus, memudar saat tahan
        const t = breathRef.current;
        const lewat = t.phaseSec - t.sisa;
        const tahan = phase === 'HOLD_IN';
        const terang = tahan ? Math.max(0, 1 - lewat / 0.6) : 1;
        smoke.update(dtDetik, input);
        if (terang > 0) {
          if (smoke instanceof BreathSmokeFlow) {
            smoke.redup = terang;
            smoke.tanpaCincin = true;
          }
          smoke.draw(ctx);
        } else {
          smoke.clear();
        }
      } else if (styleRef.current === 'awan') {
        const pulse = getPulse();
        smoke.hidePool = true;
        pulse.setFrame(W, H, canvas.clientWidth, canvas.clientHeight);
        pulse.setAccent(accentRef.current);
        pulse.setGlass(glassRef.current);
        if (cycleRef.current) pulse.setCycle(cycleRef.current);
        pulse.update(dtDetik, input);
        smoke.update(dtDetik, input);
        pulse.draw(ctx);
        smoke.draw(ctx);
      } else {
        smoke.hidePool = false;
        smoke.update(dtDetik, input);
        smoke.draw(ctx);
      }

      if (panahRef.current && face) {
        const skala = Math.max(canvas.clientWidth / W, canvas.clientHeight / H) || 1;
        const tinggiTampak = Math.min(H, canvas.clientHeight / skala || H);
        const t = breathRef.current;
        gambarPanahPerut(ctx, face, (H + tinggiTampak) / 2 - tinggiTampak * 0.15, t.phase, t.phaseSec, t.sisa);
      }

      if (starsRef.current) {
        starsRef.current.update(dtDetik);
        starsRef.current.draw(ctx);
      }

      if (showPointsRef.current && s) {
        const p98 = s[98];
        const p327 = s[327];
        const p13 = s[13];
        const p14 = s[14];

        if (p98 && p327) {
          ctx.fillStyle = '#00e5ff';
          for (const p of [p98, p327]) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (p13 && p14) {
          const mx = (p13.x + p14.x) / 2;
          const my = (p13.y + p14.y) / 2;
          ctx.fillStyle = '#ff4dd2';
          ctx.beginPath();
          ctx.arc(mx, my, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    [canvasRef, videoRef, breathRef, getSmoke, getPulse]
  );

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

  const loop = useCallback(
    (now: number) => {
      if (!runningRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        lastRafTsRef.current = now;
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const prev = lastRafTsRef.current;
      const dtDetik = prev !== null ? Math.max(0, (now - prev) / 1000) : 0;
      lastRafTsRef.current = now;

      fpsRef.current.frames++;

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

      draw(dtDetik);
      updateDebug(performance.now());
      rafRef.current = requestAnimationFrame(loop);
    },
    [videoRef, draw, updateDebug]
  );

  const startCamera = useCallback(async (): Promise<boolean> => {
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
      if (!video) throw new Error(tx('Elemen video tidak ditemukan', 'Video element not found'));
      video.srcObject = stream;
      await video.play();

      getSmoke();
      getPulse();

      if (!workerRef.current) {
        const worker = new Worker(new URL('./vision.worker.ts', import.meta.url), {
          type: 'module',
        });
        workerRef.current = worker;
        worker.onerror = (err) => {
          const msg = err.message || tx('Error pada Web Worker pelacakan wajah.', 'Face tracking worker error.');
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
      lastRafTsRef.current = null;
      fpsRef.current = { frames: 0, last: performance.now() };
      detRef.current = { count: 0, last: performance.now() };
      debugTimerRef.current = 0;
      rafRef.current = requestAnimationFrame(loop);
      return true;
    } catch (err) {
      const e = err as Error;
      let msg = tx('Gagal memulai kamera.', 'Could not start the camera.');
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        msg = tx('Izin kamera ditolak. Mohon izinkan akses kamera.', 'Camera permission denied. Please allow camera access.');
      } else if (e.name === 'NotFoundError') {
        msg = tx('Kamera tidak ditemukan.', 'No camera found.');
      } else if (e.message) {
        msg = `Error: ${e.message}`;
      }
      workerErrorRef.current = msg;
      setDebug((d) => ({ ...d, error: msg }));
      stopCamera();
      return false;
    }
  }, [videoRef, getSmoke, getPulse, loop, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [stopCamera]);

  return {
    debug,
    startCamera,
    stopCamera,
    clearSmoke,
    triggerStars,
    clearStars,
  };
}
