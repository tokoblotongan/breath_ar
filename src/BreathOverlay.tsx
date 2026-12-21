import type { CSSProperties } from 'react';
import { anchorFor } from './breathAnchors';
import type { Technique } from './techniques';

interface OverlayProps {
  technique: Technique;
  running: boolean;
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

  // deduplikasi persen yang terlalu dekat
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

function dashSweepStops(
  range: PhaseRange | null,
  from: number,
  to: number
): string {
  if (!range) return `0%, 100% { stroke-dashoffset: ${from}; }`;
  return `
    0% { stroke-dashoffset: ${from}; }
    ${f(range.start)}% { stroke-dashoffset: ${from}; }
    ${f(range.end)}% { stroke-dashoffset: ${to}; }
    100% { stroke-dashoffset: ${to}; }
  `;
}

function dotDriftStops(
  range: PhaseRange | null,
  fromX: number,
  toX: number
): string {
  if (!range) return '0%, 100% { opacity: 0; transform: translateX(0px); }';
  const dur = range.end - range.start;
  const fade = Math.min(3, dur * 0.2);
  return `
    0% { opacity: 0; transform: translateX(${fromX}px); }
    ${f(range.start)}% { opacity: 0; transform: translateX(${fromX}px); }
    ${f(range.start + fade)}% { opacity: 0.9; }
    ${f(range.end - fade)}% { opacity: 0.85; }
    ${f(range.end)}% { opacity: 0; transform: translateX(${toX}px); }
    100% { opacity: 0; transform: translateX(${toX}px); }
  `;
}

function buildKeyframes(technique: Technique, timing: CycleTiming): string {
  const id = technique.id;
  const { inRange, holdInRange, outRange, holdOutRange } = timing;
  const holdRanges = [holdInRange, holdOutRange].filter(
    (r): r is PhaseRange => r !== null
  );

  let css = `
@keyframes ba-in-op-${id} {
  ${windowOpacityStops(inRange ? [inRange] : [], 1)}
}
@keyframes ba-out-op-${id} {
  ${windowOpacityStops(outRange ? [outRange] : [], 1)}
}
@keyframes ba-hold-op-${id} {
  ${windowOpacityStops(holdRanges, 0.85)}
}
@keyframes ba-in-dash-${id} {
  ${dashSweepStops(inRange, 46, -96)}
}
@keyframes ba-out-dash-${id} {
  ${dashSweepStops(outRange, 46, -96)}
}
@keyframes ba-in-dot-${id} {
  ${dotDriftStops(inRange, 320, 0)}
}
@keyframes ba-out-dot-${id} {
  ${dotDriftStops(outRange, 0, 320)}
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

  if (id === 'bibir-mengerucut' && outRange) {
    const dur = outRange.end - outRange.start;
    const fade = Math.min(3, dur * 0.2);
    css += `
@keyframes ba-bubble-${id} {
  0% { opacity: 0; transform: translateX(0px) scale(0.6); }
  ${f(outRange.start)}% { opacity: 0; transform: translateX(0px) scale(0.6); }
  ${f(outRange.start + fade)}% { opacity: 0.78; }
  ${f(outRange.end - fade)}% { opacity: 0.5; }
  ${f(outRange.end)}% { opacity: 0; transform: translateX(260px) scale(1.6); }
  100% { opacity: 0; transform: translateX(260px) scale(1.6); }
}
`;
  }

  if (id === 'seimbang' && inRange && outRange) {
    // Gelombang sinus/gunung halus: x = 620..960, y = 415..680
    // INHALE (0..50%): naik dari (620, 680) ke (790, 415)
    // EXHALE (50..100%): turun dari (790, 415) ke (960, 680)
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
          style={playStyle(running, {
            transformBox: 'view-box',
            transformOrigin: '400px 430px',
            animation: `ba-santai-rings-${id} ${dur} linear infinite`,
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
          style={playStyle(running, {
            animation: `ba-kotak-trace-${id} ${dur} linear infinite`,
          })}
        />
      </svg>
    );
  }

  return null;
}

/** Elemen siklus napas di depan figur (IN, HOLD, OUT + elemen khas kanan). */
export function BreathFrontOverlay({ technique, running }: OverlayProps) {
  const id = technique.id;
  const accent = technique.accent;
  const anchor = anchorFor(id);
  const timing = computeTiming(technique);
  const dur = `${timing.total}s`;
  const keyframesCss = buildKeyframes(technique, timing);

  const nx = anchor.nose.x;
  const ny = anchor.nose.y;
  const outPt = anchor.outPort === 'nose' ? anchor.nose : anchor.mouth;
  const ox = outPt.x;
  const oy = outPt.y;

  const isPursed = id === 'bibir-mengerucut';
  const isBalanced = id === 'seimbang';
  const hasHold =
    timing.holdInRange !== null || timing.holdOutRange !== null;

  const inGradId = `ba-in-grad-${id}`;
  const outGradId = `ba-out-grad-${id}`;

  return (
    <>
      <style>{keyframesCss}</style>
      <svg
        className="breath-svg breath-svg-front"
        viewBox="0 0 1024 1024"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          {/* Tarik napas: memudar ke kanan (transparan di x=960, pekat di hidung) */}
          <linearGradient
            id={inGradId}
            gradientUnits="userSpaceOnUse"
            x1={nx}
            y1="0"
            x2="960"
            y2="0"
          >
            <stop offset="0%" stopColor={accent} stopOpacity="0.95" />
            <stop offset="55%" stopColor={accent} stopOpacity="0.65" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
          {/* Hembus napas: pekat di jangkar, transparan di ujung kanan */}
          <linearGradient
            id={outGradId}
            gradientUnits="userSpaceOnUse"
            x1={ox}
            y1="0"
            x2="960"
            y2="0"
          >
            <stop offset="0%" stopColor={accent} stopOpacity="0.95" />
            <stop offset="60%" stopColor={accent} stopOpacity="0.6" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Elemen khas: bulan sabit + 5 bintang (4-7-8) */}
        {id === '4-7-8' && (
          <g>
            <path
              d="M 822 128 A 65 65 0 1 0 865 232 A 50 50 0 1 1 822 128 Z"
              fill={accent}
              style={playStyle(running, {
                animation: `ba-moon-pulse-${id} ${dur} linear infinite`,
              })}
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
              style={playStyle(running, {
                animation: `ba-sine-dot-${id} ${dur} linear infinite`,
              })}
            >
              <circle cx="620" cy="680" r="22" fill={accent} opacity="0.22" />
              <circle cx="620" cy="680" r="11" fill={accent} />
            </g>
          </g>
        )}

        {/* GRUP 1: IN (selalu masuk ke HIDUNG) */}
        <g
          style={playStyle(running, {
            animation: `ba-in-op-${id} ${dur} linear infinite`,
          })}
        >
          {[
            {
              d: `M 945 ${ny - 34} C 815 ${ny - 42}, 700 ${ny - 18}, ${nx + 6} ${ny - 4}`,
              w: 12,
            },
            {
              d: `M 920 ${ny} C 790 ${ny + 12}, 685 ${ny - 10}, ${nx + 4} ${ny}`,
              w: 10,
            },
            {
              d: `M 890 ${ny + 34} C 770 ${ny + 42}, 675 ${ny + 18}, ${nx + 6} ${ny + 4}`,
              w: 10,
            },
          ].map((line, i) => (
            <path
              key={i}
              d={line.d}
              fill="none"
              stroke={`url(#${inGradId})`}
              strokeWidth={line.w}
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="46 100"
              style={playStyle(running, {
                animation: `ba-in-dash-${id} ${dur} linear infinite`,
              })}
            />
          ))}
          {[
            { cx: nx + 18, cy: ny - 26, r: 7 },
            { cx: nx + 42, cy: ny + 6, r: 6 },
            { cx: nx + 24, cy: ny + 30, r: 8 },
            { cx: nx + 56, cy: ny - 14, r: 5 },
          ].map((pt, i) => (
            <circle
              key={i}
              cx={pt.cx}
              cy={pt.cy}
              r={pt.r}
              fill={accent}
              className="ba-reduced-damp"
              style={playStyle(running, {
                animation: `ba-in-dot-${id} ${dur} linear infinite`,
              })}
            />
          ))}
        </g>

        {/* GRUP 2: HOLD (cincin tenang saat HOLD_IN & HOLD_OUT) */}
        {hasHold && (
          <g
            style={playStyle(running, {
              animation: `ba-hold-op-${id} ${dur} linear infinite`,
            })}
          >
            <g
              className="ba-reduced-damp"
              style={playStyle(running, {
                transformBox: 'fill-box',
                transformOrigin: 'center',
                animation: `ba-hold-ring-${id} 2.6s ease-in-out infinite`,
              })}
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

        {/* GRUP 3: OUT (keluar ke kanan dari jangkar outPort) */}
        <g
          style={playStyle(running, {
            animation: `ba-out-op-${id} ${dur} linear infinite`,
          })}
        >
          {isPursed ? (
            <>
              <path
                d={`M ${ox + 4} ${oy} L 945 ${oy}`}
                fill="none"
                stroke={`url(#${outGradId})`}
                strokeWidth="10"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray="46 100"
                style={playStyle(running, {
                  animation: `ba-out-dash-${id} ${dur} linear infinite`,
                })}
              />
              <path
                d={`M ${ox + 12} ${oy - 22} C 690 ${oy - 28}, 810 ${oy - 24}, 910 ${oy - 22}`}
                fill="none"
                stroke={`url(#${outGradId})`}
                strokeWidth="4"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray="46 100"
                style={playStyle(running, {
                  animation: `ba-out-dash-${id} ${dur} linear infinite`,
                })}
              />
              <path
                d={`M ${ox + 12} ${oy + 22} C 690 ${oy + 28}, 810 ${oy + 24}, 910 ${oy + 22}`}
                fill="none"
                stroke={`url(#${outGradId})`}
                strokeWidth="4"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray="46 100"
                style={playStyle(running, {
                  animation: `ba-out-dash-${id} ${dur} linear infinite`,
                })}
              />
              {[
                { cx: ox + 36, cy: oy - 16, r: 10 },
                { cx: ox + 66, cy: oy + 18, r: 10 },
                { cx: ox + 98, cy: oy - 4, r: 10 },
              ].map((b, i) => (
                <circle
                  key={i}
                  cx={b.cx}
                  cy={b.cy}
                  r={b.r}
                  fill="none"
                  stroke={accent}
                  strokeWidth="4"
                  className="ba-bubble ba-reduced-damp"
                  style={playStyle(running, {
                    animation: `ba-bubble-${id} ${dur} linear infinite`,
                  })}
                />
              ))}
            </>
          ) : (
            <>
              {[
                {
                  d: `M ${ox + 4} ${oy - 6} C 675 ${oy - 32}, 795 ${oy - 44}, 950 ${oy - 28}`,
                  w: 13,
                },
                {
                  d: `M ${ox + 4} ${oy} C 690 ${oy + 12}, 805 ${oy - 10}, 920 ${oy + 4}`,
                  w: 11,
                },
                {
                  d: `M ${ox + 4} ${oy + 6} C 675 ${oy + 34}, 790 ${oy + 44}, 890 ${oy + 30}`,
                  w: 10,
                },
              ].map((line, i) => (
                <path
                  key={i}
                  d={line.d}
                  fill="none"
                  stroke={`url(#${outGradId})`}
                  strokeWidth={line.w}
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray="46 100"
                  style={playStyle(running, {
                    animation: `ba-out-dash-${id} ${dur} linear infinite`,
                  })}
                />
              ))}
              {[
                { cx: ox + 26, cy: oy - 22, r: 7 },
                { cx: ox + 52, cy: oy + 12, r: 6 },
                { cx: ox + 30, cy: oy + 32, r: 8 },
                { cx: ox + 78, cy: oy - 8, r: 5 },
              ].map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.cx}
                  cy={pt.cy}
                  r={pt.r}
                  fill={accent}
                  className="ba-reduced-damp"
                  style={playStyle(running, {
                    animation: `ba-out-dot-${id} ${dur} linear infinite`,
                  })}
                />
              ))}
            </>
          )}
        </g>
      </svg>
    </>
  );
}
