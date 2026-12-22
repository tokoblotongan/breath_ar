import { useEffect, useRef } from 'react';
import { SlideSmoke, type SlidePhase } from './slideSmoke';
import { anchorFor } from './breathAnchors';
import type { Technique } from './techniques';

type OutPort = 'nose' | 'mouth';

interface Props {
  technique: Technique;
  running: boolean;
}

export const SLIDE_SMOKE_COLORS: Record<string, string[]> = {
  santai: ['#6aa6ee', '#a9ccf5'],
  kotak: ['#5fae9c', '#a9d6cb'],
  '4-7-8': ['#8b73ff', '#c0b3ff'],
  'bibir-mengerucut': ['#f39868', '#f8c3a8'],
  seimbang: ['#3fbdb6', '#9be0db'],
};

// Cache per technique.id di tingkat modul; dibuat saat slide pertama kali running
const smokeCache = new Map<string, SlideSmoke>();

function getSmoke(technique: Technique): SlideSmoke {
  const existing = smokeCache.get(technique.id);
  if (existing) return existing;
  const colors = SLIDE_SMOKE_COLORS[technique.id] ?? ['#9bbcf0'];
  const smoke = new SlideSmoke(colors);
  smokeCache.set(technique.id, smoke);
  return smoke;
}

interface CycleStep {
  phase: SlidePhase;
  dur: number;
}

function buildSteps(technique: Technique): CycleStep[] {
  const d = technique.durations;
  const steps: CycleStep[] = [];
  if (d.INHALE > 0) steps.push({ phase: 'INHALE', dur: d.INHALE });
  if (d.HOLD_IN > 0) steps.push({ phase: 'HOLD_IN', dur: d.HOLD_IN });
  if (d.EXHALE > 0) steps.push({ phase: 'EXHALE', dur: d.EXHALE });
  if (d.HOLD_OUT > 0) steps.push({ phase: 'HOLD_OUT', dur: d.HOLD_OUT });
  return steps;
}

export default function SlideSmokeCanvas({ technique, running }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const hiddenRef = useRef(false);

  // ResizeObserver: ukuran buffer = lebar kontainer * min(dpr, 2), persegi
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.max(1, Math.round(rect.width * dpr));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // visibilitychange: stop saat hidden, lanjut saat terlihat
  useEffect(() => {
    const onVis = () => {
      hiddenRef.current = document.hidden;
      if (document.hidden) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      } else if (running && rafRef.current === null) {
        lastTsRef.current = null;
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const tick = (now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const smoke = getSmoke(technique);
    const steps = buildSteps(technique);
    const total = steps.reduce((a, s) => a + s.dur, 0) || 1;

    const prev = lastTsRef.current;
    lastTsRef.current = now;
    const dt = prev !== null ? Math.min((now - prev) / 1000, 0.05) : 0;
    elapsedRef.current += dt;

    let t = elapsedRef.current % total;
    let cur: CycleStep = steps[0];
    for (const s of steps) {
      if (t < s.dur) {
        cur = s;
        break;
      }
      t -= s.dur;
    }
    const phaseDur = cur.dur;

    const anchor = anchorFor(technique.id);
    const nose = anchor.nose;
    const out = anchor.outPort === 'nose' ? anchor.nose : anchor.mouth;
    const outPort: OutPort = anchor.outPort === 'nose' ? 'nose' : 'mouth';

    const scale = canvas.width / 1024;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, 1024, 1024);

    // Lampiran slideSmoke.ts saat ini bertanda tangan 5 argumen
    // (dt, phase, phaseSec, nose, out). Bila versi dengan OutPort tersedia,
    // kirim argumen ke-6:
    //   (smoke.update as unknown as (dt: number, p: SlidePhase, s: number, n: typeof nose, o: typeof out, op: OutPort) => void)(
    //     dt, cur.phase, phaseDur, nose, out, outPort
    //   );
    // Untuk sekarang, panggil sesuai tanda tangan lampiran:
    smoke.update(dt, cur.phase, phaseDur, nose, out);
    void outPort;
    smoke.draw(ctx);

    if (running && !hiddenRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }
  };

  // mulai/berhenti saat running berubah
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const smoke = getSmoke(technique);

    if (running) {
      elapsedRef.current = 0;
      smoke.clear();
      lastTsRef.current = null;
      hiddenRef.current = document.hidden;
      if (!document.hidden) {
        rafRef.current = requestAnimationFrame(tick);
      }
    } else {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      smoke.clear();
      const scale = canvas.width / 1024;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, 1024, 1024);
    }
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, technique.id]);

  return (
    <div ref={wrapRef} className="slide-smoke-wrap">
      <canvas ref={canvasRef} className="slide-smoke-canvas" />
    </div>
  );
}
