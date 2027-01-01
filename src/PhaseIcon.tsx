import type { CSSProperties } from 'react';
import { tx } from './locales';

export type IconPhase = 'INHALE' | 'HOLD_IN' | 'EXHALE' | 'HOLD_OUT';
export type IconExit = 'mouth' | 'nose' | 'any';

interface Props {
  phase: IconPhase;
  exit?: IconExit;     // dipakai pada EXHALE
  accent?: string;     // warna cincin & aliran udara
  animate?: boolean;   // false = gambar diam
  className?: string;
  style?: CSSProperties;
}

const HAIR = '#5d7791';
const SKIN = '#b9c8dc';
const SKIN_SHADE = '#8fa4c4';
const SHIRT = '#86a1d0';

// jalur aliran udara, titik awal = hidung / mulut, mengalir ke kanan
const OUT_MOUTH = [
  'M162 167C190 140 214 172 244 152C266 138 288 146 300 160',
  'M160 170C192 196 224 160 254 186C272 200 294 194 306 178',
  'M164 164C196 166 220 176 250 168C268 162 284 164 298 170',
];
const OUT_NOSE = [
  'M172 148C200 120 224 152 254 134C276 122 296 130 308 144',
  'M171 151C203 176 232 142 262 168C280 182 300 176 312 160',
  'M170 146C204 150 228 160 258 148C276 140 292 140 306 146',
];
// inhale: dari kanan jauh menuju hidung (arah digambar dari hidung, animasi berbalik)
const IN_PATHS = OUT_NOSE;

export default function PhaseIcon({
  phase, exit = 'any', accent = '#7fcbe0', animate = true, className, style,
}: Props) {
  const fromNose = exit === 'nose';
  const uid = `pi-${phase}`;
  const streams = phase === 'INHALE' ? IN_PATHS : fromNose ? OUT_NOSE : OUT_MOUTH;
  const showStreams = phase === 'INHALE' || phase === 'EXHALE';
  const dir = phase === 'INHALE' ? 1 : -1; // arah gerak garis putus-putus
  const ringSec = phase === 'INHALE' ? 3 : phase === 'EXHALE' ? 4 : 5;

  const ringRadii = [30, 54, 78, 102, 126];
  const rings = ringRadii.map((r, i) => {
    const base = 0.34 - i * 0.04;
    if (!animate) {
      return <circle key={i} cx="155" cy="155" r={r} fill="none" stroke={accent}
        strokeOpacity={phase === 'HOLD_OUT' ? base * 0.6 : base} strokeWidth="12"
        strokeDasharray={phase === 'HOLD_OUT' ? '10 9' : undefined} />;
    }
    const from = phase === 'INHALE' ? r + 24 : phase === 'EXHALE' ? r - 12 : r - 4;
    const to = phase === 'INHALE' ? r - 12 : phase === 'EXHALE' ? r + 24 : r + 4;
    const values = phase === 'HOLD_IN' || phase === 'HOLD_OUT' ? `${from};${to};${from}` : `${from};${to}`;
    return (
      <circle key={i} cx="155" cy="155" r={r} fill="none" stroke={accent} strokeOpacity={base} strokeWidth="12"
        strokeDasharray={phase === 'HOLD_OUT' ? '10 9' : undefined}>
        <animate attributeName="r" values={values} dur={`${ringSec}s`} repeatCount="indefinite" />
      </circle>
    );
  });

  return (
    <svg
      viewBox="0 0 340 300"
      role="img"
      aria-label={
        phase === 'INHALE' ? tx('Tarik napas lewat hidung', 'Breathe in through the nose')
        : phase === 'EXHALE' ? (fromNose ? tx('Hembuskan lewat hidung', 'Breathe out through the nose') : tx('Hembuskan lewat mulut', 'Breathe out through the mouth'))
        : phase === 'HOLD_IN' ? tx('Tahan napas', 'Hold your breath') : tx('Tahan, paru kosong', 'Hold, lungs empty')
      }
      className={className}
      style={{ width: '100%', height: 'auto', display: 'block', ...style }}
    >
      <defs>
        <linearGradient id={`${uid}-flow`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8ed1c8" /><stop offset="1" stopColor="#7fbfe6" />
        </linearGradient>
      </defs>

      {rings}

      {/* leher, kepala, rambut, baju */}
      <path d="M104 186L112 244L150 244C148 228 150 214 146 200Z" fill={SKIN_SHADE} />
      <path
        d="M150 70C154 90 150 104 156 118C162 128 176 138 172 146C170 151 164 150 160 152C164 158 164 162 160 165C163 169 162 172 157 174C159 186 154 196 146 201C134 208 116 206 104 196C70 190 30 150 28 100C26 60 60 36 100 38C128 40 146 54 150 70Z"
        fill={SKIN} />
      <path
        d="M28 112C16 70 50 34 100 36C124 38 140 50 146 62C130 60 112 68 106 82C100 92 98 112 98 132C80 124 66 128 60 148C50 142 34 132 28 112Z"
        fill={HAIR} />
      <ellipse cx="72" cy="140" rx="9" ry="14" fill={SKIN_SHADE} />
      <path d="M8 288C14 262 40 248 62 242C80 254 108 258 132 242C142 254 148 270 144 288Z" fill={SHIRT} />

      {/* wajah */}
      <path d="M127 112Q136 119 146 112" fill="none" stroke={HAIR} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M125 101Q136 96 148 101" fill="none" stroke={HAIR} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M150 168Q155 172 159 168" fill="none" stroke={SKIN_SHADE} strokeWidth="2.4" strokeLinecap="round" />

      {/* aliran udara */}
      {showStreams && (
        <g>
          {streams.map((d, i) => (
            <g key={i}>
              <path d={d} fill="none" stroke={accent} strokeOpacity="0.22" strokeWidth="7" strokeLinecap="round" />
              <path d={d} fill="none" stroke={`url(#${uid}-flow)`} strokeWidth="5" strokeLinecap="round"
                strokeDasharray={animate ? '70 40' : undefined} strokeOpacity={animate ? 0.95 : 0.8 - i * 0.15}>
                {animate && (
                  <animate attributeName="stroke-dashoffset" values={dir > 0 ? '0;-110' : '0;110'}
                    dur="2.2s" begin={`${i * 0.3}s`} repeatCount="indefinite" />
                )}
              </path>
            </g>
          ))}
          {phase === 'INHALE' && (
            <path d="M184 140l-12 6 10 8" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {phase === 'EXHALE' && [[286, 150, 3], [298, 164, 2.4], [292, 176, 2], [306, 154, 2]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={accent} opacity="0.7">
              {animate && <animate attributeName="opacity" values="0.2;0.8;0.2" dur="2.4s" begin={`${i * 0.4}s`} repeatCount="indefinite" />}
            </circle>
          ))}
        </g>
      )}

      {phase === 'HOLD_OUT' && (
        <g opacity="0.75" fill={accent}>
          <rect x="268" y="34" width="10" height="32" rx="4" />
          <rect x="288" y="34" width="10" height="32" rx="4" />
        </g>
      )}
    </svg>
  );
}
