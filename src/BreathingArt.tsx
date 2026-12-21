import { useEffect, useState } from 'react';
import PhaseIcon from './PhaseIcon';
import type { Technique } from './techniques';

interface Props {
  technique: Technique;
  running?: boolean;
}

type ImgStage = 'primary' | 'fallback' | 'missing';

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

function buildKeyframes(technique: Technique): { css: string; total: number } {
  const d = technique.durations;
  const phases: { name: string; dur: number; scaleEnd: number }[] = [];
  if (d.INHALE > 0) phases.push({ name: 'INHALE', dur: d.INHALE, scaleEnd: 1.12 });
  if (d.HOLD_IN > 0) phases.push({ name: 'HOLD_IN', dur: d.HOLD_IN, scaleEnd: 1.12 });
  if (d.EXHALE > 0) phases.push({ name: 'EXHALE', dur: d.EXHALE, scaleEnd: 1 });
  if (d.HOLD_OUT > 0) phases.push({ name: 'HOLD_OUT', dur: d.HOLD_OUT, scaleEnd: 1 });

  const total = phases.reduce((a, p) => a + p.dur, 0) || 1;
  const lines: string[] = [];
  let acc = 0;
  lines.push('0% { transform: scale(1); opacity: 0.95; }');
  for (const p of phases) {
    acc += p.dur;
    const pct = (acc / total) * 100;
    if (pct < 100) {
      lines.push(`${pct.toFixed(2)}% { transform: scale(${p.scaleEnd}); opacity: 1; }`);
    }
  }
  lines.push('100% { transform: scale(1); opacity: 0.95; }');

  const name = `breath-${technique.id}`;
  const css = `@keyframes ${name} {\n${lines.join('\n')}\n}`;
  return { css, total };
}

export default function BreathingArt({ technique, running = true }: Props) {
  const reduced = useReducedMotion();
  const { css, total } = buildKeyframes(technique);
  const animName = `breath-${technique.id}`;
  const [imgStage, setImgStage] = useState<ImgStage>(() =>
    technique.image ? 'primary' : 'fallback'
  );

  // reset jika teknik atau gambar berubah
  useEffect(() => {
    setImgStage(technique.image ? 'primary' : 'fallback');
  }, [technique.id, technique.image]);

  const fallback = '/illustrations/napas.webp';
  const useHue = imgStage === 'fallback';
  const src = imgStage === 'primary' && technique.image ? technique.image : fallback;

  if (imgStage === 'missing') {
    return (
      <div className="breathing-art">
        <PhaseIcon
          phase="INHALE"
          exit={technique.exit}
          accent={technique.accent}
          animate={!reduced && running}
        />
      </div>
    );
  }

  return (
    <div
      className="breathing-art"
      data-technique={technique.id}
      data-img-stage={imgStage}
      style={{
        filter: useHue ? `hue-rotate(${technique.hue}deg)` : undefined,
      }}
    >
      <style>{css}</style>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        onError={() => {
          setImgStage((prev) => (prev === 'primary' ? 'fallback' : 'missing'));
        }}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          background: 'transparent',
          willChange: 'transform',
          animationName: reduced ? 'none' : animName,
          animationDuration: `${total}s`,
          animationTimingFunction: 'ease-in-out',
          animationIterationCount: 'infinite',
          animationPlayState: running ? 'running' : 'paused',
        }}
      />
    </div>
  );
}
