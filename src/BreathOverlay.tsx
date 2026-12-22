import type { CSSProperties } from 'react';
import AirFlow, { type AirVariant } from './AirFlow';
import { anchorFor, type AnchorPoint } from './breathAnchors';
import type { Technique } from './techniques';

interface OverlayProps {
  technique: Technique;
  running: boolean;
  airFlow?: boolean;
}

interface PhaseRange {
  start: number;
  end: number;
}

interface CycleTiming {
  total: number;
  inRange: PhaseRange | null;
  holdInRange: PhaseRange | null;
  outRange: PhaseRange | null;
  holdOutRange: PhaseRange | null;
}

const AIR_TINT: Record<string, string> = {
  santai: '#9CC4F2',
  kotak: '#9CCDC1',
  '4-7-8': '#B7A6FF',
  'bibir-mengerucut': '#F7B79B',
  seimbang: '#8ED9D4',
};

const AIR_VARIANT: Record<string, AirVariant> = {
  santai: 'wide',
  kotak: 'wide',
  '4-7-8': 'long',
  'bibir-mengerucut': 'pursed',
  seimbang: 'wide',
};

function computeTiming(technique: Technique): CycleTiming {
  const { INHALE, HOLD_IN, EXHALE, HOLD_OUT } = technique.durations;
  const total = INHALE + HOLD_IN + EXHALE + HOLD_OUT || 1;
  let cur = 0;

  const take = (dur: number): PhaseRange | null => {
    if (dur <= 0) return null;
    const start = (cur / total) * 100;
    cur += dur;
    const end = (cur / total) * 100;
    return { start, end };
  };

  return {
    total,
    inRange: take(INHALE),
    holdInRange: take(HOLD_IN),
    outRange: take(EXHALE),
    holdOutRange: take(HOLD_OUT),
  };
}

function f(n: number): string {
  return n.toFixed(2);
}

function playStyle(running: boolean, extra?: CSSProperties): CSSProperties {
  return {
    animationPlayState: running ? 'running' : 'paused',
    ...extra,
  };
}

function animStyle(
  running: boolean,
  animationName: string,
  animationDuration: string,
  animationTimingFunction: string,
  extra?: CSSProperties
): CSSProperties {
  return {
    animationName,
    animationDuration,
    animationTimingFunction,
    animationIterationCount: 'infinite',
    animationPlayState: running ? 'running' : 'paused',
    ...extra,
  };
}

function windowOpacityStops(ranges: PhaseRange[], peak = 1): string {
  if (ranges.length === 0) return '0%, 100% { opacity: 0; }';
  const entries: { p: number; o: number }[] = [{ p: 0, o: 0 }];

  for (const r of ranges) {
    const dur = r.end - r.start;
    const fade = Math.min(2.4, dur * 0.16);
    entries.push({ p: Math.max(0.01, r.start), o: 0 });
    entries.push({ p: Math.min(99.9, r.start + fade), o: peak });
    entries.push({ p: Math.max(r.start + fade + 0.01, r.end - fade), o: peak });
    entries.push({ p: Math.min(99.99, r.end), o: 0 });
  }
  entries.push({ p: 100, o: 0 });
  entries.sort((a, b) => a.p - b.p);

  const dedup: { p: number; o: number }[] = [];
  for (const e of entries) {
    const last = dedup[dedup.length - 1];
    if (last && Math.abs(last.p - e.p) < 0.05) {
      dedup[dedup.length - 1] = e;
    } else {
      dedup.push(e);
    }
  }
  return dedup.map((e) => `${f(e.p)}% { opacity: ${e.o}; }`).join('\n');
}

function fitScale(x: number, variant: AirVariant, mode: 'in' | 'out'): number {
  const sx = variant === 'long' ? 1.18 : variant === 'pursed' ? 0.8 : 1;
  const maxLocal = mode === 'out' ? 430 * 1.08 * sx : (70 + 430 * 1.1) * sx;
  const avail = 1004 - x; // sisakan margin kanan dalam viewBox 1024
  return Math.min(1, avail / maxLocal);
}

function wrapScaleTransform(pt: AnchorPoint, scale: number): string | undefined {
  if (scale >= 1) return undefined;
  return `translate(${pt.x} ${pt.y}) scale(${scale.toFixed(3)}) translate(${-pt.x} ${-pt.y})`;
}

function buildKeyframes(technique: Technique, timing: CycleTiming): string {
  const id = technique.id;
  const { inRange, holdInRange, outRange, holdOutRange } = timing;
  const holdRanges = [holdInRange, holdOutRange].filter(
    (r): r is PhaseRange => r !== null
  );

  let css = `
@keyframes ba-hold-op-${id} {
  ${windowOpacityStops(holdRanges, 0.85)}
}
@keyframes ba-hold-ring-${id} {
  0%, 100% { transform: scale(0.88); }
  50% { transform: scale(1.12); }
}
`;

  if (id === 'santai' && inRange && holdInRange && outRange) {
    const hMid = (holdInRange.start + holdInRange.end) / 2;
    css += `
@keyframes ba-santai-rings-${id} {
  0% { transform: scale(1.03); }
  ${f(inRange.end)}% { transform: scale(0.95); }
  ${f(hMid)}% { transform: scale(1.04); }
  ${f(holdInRange.end)}% { transform: scale(1.00); }
  ${f(outRange.end - 2)}% { transform: scale(1.05); }
  100% { transform: scale(1.03); }
}
`;
  }

  if (id === 'kotak' && inRange && holdInRange && outRange && holdOutRange) {
    css += `
@keyframes ba-kotak-trace-${id} {
  0% { stroke-dashoffset: 100; }
  ${f(inRange.end)}% { stroke-dashoffset: 75; }
  ${f(holdInRange.end)}% { stroke-dashoffset: 50; }
  ${f(outRange.end)}% { stroke-dashoffset: 25; }
  100% { stroke-dashoffset: 0; }
}
`;
  }

  if (id === '4-7-8' && holdInRange) {
    const hSpan = holdInRange.end - holdInRange.start;
    const step = hSpan / 4;
    css += `
@keyframes ba-moon-pulse-${id} {
  0% { opacity: 0.78; }
  ${f(holdInRange.start)}% { opacity: 0.72; }
  ${f(holdInRange.start + step)}% { opacity: 1; }
  ${f(holdInRange.start + step * 2)}% { opacity: 0.7; }
  ${f(holdInRange.start + step * 3)}% { opacity: 1; }
  ${f(holdInRange.end)}% { opacity: 0.78; }
  100% { opacity: 0.78; }
}
`;
  }

  if (id === 'seimbang' && inRange && outRange) {
    const frames: string[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      const x = 620 + p * 340;
      const y = 547.5 + 132.5 * Math.cos(Math.PI * 2 * p);
      const dx = x - 620;
      const dy = y - 680;
      const op = p < 0.04 ? p / 0.04 : p > 0.96 ? (1 - p) / 0.04 : 1;
      frames.push(
        `${f(p * 100)}% { transform: translate(${f(dx)}px, ${f(dy)}px); opacity: ${f(op)}; }`
      );
    }
    css += `
@keyframes ba-sine-dot-${id} {
  ${frames.join('\n  ')}
}
`;
  }

  return css;
}

/** Elemen khas di belakang figur (lingkaran santai, bingkai kotak). */
export function BreathBackOverlay({ technique, running }: OverlayProps) {
  const id = technique.id;
  const accent = technique.accent;
  const timing = computeTiming(technique);
  const dur = `${timing.total}s`;

  if (id === 'santai') {
    return (
      <svg
        className="breath-svg breath-svg-back"
        viewBox="0 0 1024 1024"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <g
          className="ba-reduced-damp"
          style={animStyle(running, `ba-santai-rings-${id}`, dur, 'linear', {
            transformBox: 'view-box',
            transformOrigin: '400px 430px',
          })}
        >
          {[
            { r: 150, w: 5, o: 0.42 },
            { r: 210, w: 4, o: 0.3 },
            { r: 270, w: 3.5, o: 0.21 },
            { r: 330, w: 3, o: 0.14 },
          ].map((c) => (
            <circle
              key={c.r}
              cx="400"
              cy="430"
              r={c.r}
              fill="none"
              stroke={accent}
              strokeWidth={c.w}
              opacity={c.o}
            />
          ))}
        </g>
      </svg>
    );
  }

  if (id === 'kotak') {
    return (
      <svg
        className="breath-svg breath-svg-back"
        viewBox="0 0 1024 1024"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <rect
          x="90"
          y="130"
          width="520"
          height="540"
          rx="10"
          fill="none"
          stroke={accent}
          strokeWidth="6"
          opacity="0.3"
        />
        <rect
          x="90"
          y="130"
          width="520"
          height="540"
          rx="10"
          fill="none"
          stroke={accent}
          strokeWidth="10"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="22 78"
          style={animStyle(running, `ba-kotak-trace-${id}`, dur, 'linear')}
        />
      </svg>
    );
  }

  return null;
}

/** Elemen siklus napas di depan figur (AirFlow IN/OUT, HOLD + elemen khas kanan). */
export function BreathFrontOverlay({
  technique,
  running,
  airFlow = true,
}: OverlayProps) {
  const id = technique.id;
  const accent = technique.accent;
  const tint = AIR_TINT[id] ?? accent;
  const variant = AIR_VARIANT[id] ?? 'wide';
  const anchor = anchorFor(id);
  const timing = computeTiming(technique);
  const dur = `${timing.total}s`;
  const keyframesCss = buildKeyframes(technique, timing);

  const nx = anchor.nose.x;
  const ny = anchor.nose.y;
  const outPt = anchor.outPort === 'nose' ? anchor.nose : anchor.mouth;

  const hasHold =
    timing.holdInRange !== null || timing.holdOutRange !== null;
  const isBalanced = id === 'seimbang';

  const inScale = fitScale(anchor.nose.x, variant, 'in');
  const outScale = fitScale(outPt.x, variant, 'out');
  const svgStyle = { '--cycle': dur } as CSSProperties;

  return (
    <svg
      className="breath-svg breath-svg-front"
      viewBox="0 0 1024 1024"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      style={svgStyle}
    >
      <style>{keyframesCss}</style>

      {/* Elemen khas: bulan sabit + 5 bintang (4-7-8) */}
      {id === '4-7-8' && (
        <g>
          <path
            d="M 822 128 A 65 65 0 1 0 865 232 A 50 50 0 1 1 822 128 Z"
            fill={accent}
            style={animStyle(running, `ba-moon-pulse-${id}`, dur, 'linear')}
          />
          {[
            { cx: 718, cy: 130, r: 7, delay: '0s' },
            { cx: 902, cy: 112, r: 5.5, delay: '0.6s' },
            { cx: 938, cy: 205, r: 6.5, delay: '1.2s' },
            { cx: 738, cy: 248, r: 5, delay: '1.8s' },
            { cx: 868, cy: 292, r: 6, delay: '2.4s' },
          ].map((st, i) => (
            <circle
              key={i}
              cx={st.cx}
              cy={st.cy}
              r={st.r}
              fill={accent}
              className="ba-star-twinkle"
              style={playStyle(running, { animationDelay: st.delay })}
            />
          ))}
        </g>
      )}

      {/* Elemen khas: gelombang sinus & titik bergerak (seimbang) */}
      {isBalanced && (
        <g>
          <path
            d="M 620 680 C 676 680, 734 415, 790 415 C 846 415, 904 680, 960 680"
            fill="none"
            stroke={accent}
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.28"
          />
          <g
            className="ba-sine-dot"
            style={animStyle(running, `ba-sine-dot-${id}`, dur, 'linear')}
          >
            <circle cx="620" cy="680" r="22" fill={accent} opacity="0.22" />
            <circle cx="620" cy="680" r="11" fill={accent} />
          </g>
        </g>
      )}

      {/* IN: pita aliran masuk ke hidung */}
      {airFlow && timing.inRange && (
        <g transform={wrapScaleTransform(anchor.nose, inScale)}>
          <AirFlow
            mode="in"
            uid={id}
            x={anchor.nose.x}
            y={anchor.nose.y}
            color={accent}
            tint={tint}
            variant={variant}
            start={timing.inRange.start}
            end={timing.inRange.end}
            running={running}
          />
        </g>
      )}

      {/* HOLD: cincin tenang saat HOLD_IN & HOLD_OUT */}
      {hasHold && (
        <g
          style={animStyle(running, `ba-hold-op-${id}`, dur, 'linear')}
        >
          <g
            className="ba-reduced-damp"
            style={animStyle(
              running,
              `ba-hold-ring-${id}`,
              '2.6s',
              'ease-in-out',
              {
                transformBox: 'fill-box',
                transformOrigin: 'center',
              }
            )}
          >
            <circle
              cx={nx + 28}
              cy={ny + 18}
              r="26"
              fill="none"
              stroke={accent}
              strokeWidth="5"
              opacity="0.7"
            />
            <circle
              cx={nx + 28}
              cy={ny + 18}
              r="44"
              fill="none"
              stroke={accent}
              strokeWidth="3"
              opacity="0.38"
            />
          </g>
        </g>
      )}

      {/* OUT: pita aliran keluar dari mulut atau hidung */}
      {airFlow && timing.outRange && (
        <g transform={wrapScaleTransform(outPt, outScale)}>
          <AirFlow
            mode="out"
            uid={id}
            x={outPt.x}
            y={outPt.y}
            color={accent}
            tint={tint}
            variant={variant}
            start={timing.outRange.start}
            end={timing.outRange.end}
            running={running}
          />
        </g>
      )}
    </svg>
  );
}
