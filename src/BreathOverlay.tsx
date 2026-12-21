import type { CSSProperties } from 'react';

interface OverlayProps {
  id: string;
  running: boolean;
}

function playStyle(running: boolean, extra?: CSSProperties): CSSProperties {
  return {
    animationPlayState: running ? 'running' : 'paused',
    ...extra,
  };
}

/** Elemen latar belakang di belakang figur (lingkaran santai, bingkai kotak). */
export function BreathBackOverlay({ id, running }: OverlayProps) {
  if (id === 'santai') {
    return (
      <svg
        className="breath-svg breath-svg-back"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {[17, 23.5, 30, 36.5].map((r, i) => (
          <circle
            key={r}
            cx="40"
            cy="47"
            r={r}
            fill="none"
            stroke="#4A90E2"
            strokeWidth={i === 0 ? '0.9' : '0.65'}
            className="svg-ring-pulse"
            style={playStyle(running, {
              animationDelay: `${i * 0.55}s`,
              transformOrigin: '40px 47px',
            })}
          />
        ))}
      </svg>
    );
  }

  if (id === 'kotak') {
    return (
      <svg
        className="breath-svg breath-svg-back"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <rect
          x="7.5"
          y="22.5"
          width="57"
          height="54"
          rx="1.2"
          fill="none"
          stroke="#5B9A8B"
          strokeWidth="0.9"
          opacity="0.32"
        />
        <rect
          x="7.5"
          y="22.5"
          width="57"
          height="54"
          rx="1.2"
          fill="none"
          stroke="#5B9A8B"
          strokeWidth="1.5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="24 76"
          className="svg-box-trace"
          style={playStyle(running)}
        />
      </svg>
    );
  }

  return null;
}

/** Elemen depan (aliran udara, partikel halus, bulan sabit 4-7-8). */
export function BreathFrontOverlay({ id, running }: OverlayProps) {
  if (id === 'santai') {
    return (
      <svg
        className="breath-svg breath-svg-front"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="flow-santai" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6BA8F0" stopOpacity="0.1" />
            <stop offset="35%" stopColor="#4A90E2" stopOpacity="0.85" />
            <stop offset="85%" stopColor="#9BC4F7" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#9BC4F7" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M 52.5 51.8 C 61 50.8, 68 45.5, 78 46.5 C 85 47.2, 90 45.8, 96 43.8"
          fill="none"
          stroke="url(#flow-santai)"
          strokeWidth="2.1"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-santai"
          style={playStyle(running)}
        />
        <path
          d="M 52.5 52.5 C 62 52.8, 70 50.5, 80 51.8 C 86.5 52.6, 91.5 51.8, 97 50.5"
          fill="none"
          stroke="url(#flow-santai)"
          strokeWidth="1.35"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-santai"
          style={playStyle(running, { animationDelay: '0.45s' })}
        />
        <path
          d="M 52.5 53.2 C 60 55.2, 68 58.2, 77.5 57 C 84 56.2, 89 57.8, 94.5 59.5"
          fill="none"
          stroke="url(#flow-santai)"
          strokeWidth="1.05"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-santai"
          style={playStyle(running, { animationDelay: '0.9s' })}
        />
        {[
          { cx: 70, cy: 43, r: 0.9, delay: '0s' },
          { cx: 81, cy: 49.5, r: 1.05, delay: '0.7s' },
          { cx: 74, cy: 60.5, r: 0.75, delay: '1.2s' },
          { cx: 88, cy: 55.5, r: 0.85, delay: '1.8s' },
        ].map((d, i) => (
          <circle
            key={i}
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill="#6BA8F0"
            className="svg-dot-drift"
            style={playStyle(running, { animationDelay: d.delay })}
          />
        ))}
      </svg>
    );
  }

  if (id === 'kotak') {
    return (
      <svg
        className="breath-svg breath-svg-front"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="flow-kotak" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5B9A8B" stopOpacity="0.15" />
            <stop offset="40%" stopColor="#5B9A8B" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#86BFB1" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <path
          d="M 54.5 47.2 C 62 49.5, 69 44.5, 76.5 44 C 83.5 43.6, 89 47.2, 87 51.8 C 85.8 54.2, 82.8 54.8, 80.8 53"
          fill="none"
          stroke="url(#flow-kotak)"
          strokeWidth="2"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-kotak"
          style={playStyle(running)}
        />
        <path
          d="M 54.2 48.2 C 63 51.5, 70 51, 78 48.8 C 84 47.2, 90 48.8, 93 52"
          fill="none"
          stroke="url(#flow-kotak)"
          strokeWidth="1.25"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-kotak"
          style={playStyle(running, { animationDelay: '0.5s' })}
        />
        <path
          d="M 54.2 49.4 C 60.5 55.2, 68 58.2, 74.5 56.5 C 79.5 55.2, 81.5 59, 78.2 61.5 C 76 63.2, 73 62.2, 72.5 59.8"
          fill="none"
          stroke="url(#flow-kotak)"
          strokeWidth="1.15"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-kotak"
          style={playStyle(running, { animationDelay: '1s' })}
        />
        <path
          d="M 65.5 45.2 C 63 41, 66.8 38.2, 69.5 40.5 C 71.2 42, 70.5 44.2, 68.5 44.5"
          fill="none"
          stroke="#6FA99B"
          strokeWidth="1.05"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-kotak"
          style={playStyle(running, { animationDelay: '1.35s' })}
        />
        {[
          { cx: 79.5, cy: 41.2, r: 0.75, delay: '0.2s' },
          { cx: 88.5, cy: 56.5, r: 0.8, delay: '1.1s' },
          { cx: 69, cy: 61.5, r: 0.65, delay: '1.6s' },
        ].map((d, i) => (
          <circle
            key={i}
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill="#5B9A8B"
            className="svg-dot-drift"
            style={playStyle(running, { animationDelay: d.delay })}
          />
        ))}
      </svg>
    );
  }

  if (id === '4-7-8') {
    return (
      <svg
        className="breath-svg breath-svg-front"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="flow-478" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7B61FF" stopOpacity="0.15" />
            <stop offset="35%" stopColor="#7B61FF" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#A998FF" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        {/* Bulan sabit tenang di kanan atas */}
        <g
          className="svg-moon-float"
          style={playStyle(running, { transformOrigin: '86px 13px' })}
        >
          <path
            d="M 88.5 8.2 A 6.2 6.2 0 1 0 92.8 16.4 A 4.8 4.8 0 1 1 88.5 8.2 Z"
            fill="#5B4BC4"
          />
        </g>
        <path
          d="M 52 51.8 C 60 50.2, 67 48.2, 76 49.5 C 83.5 50.5, 89 47.8, 95 49.2"
          fill="none"
          stroke="url(#flow-478)"
          strokeWidth="2.1"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-478"
          style={playStyle(running)}
        />
        <path
          d="M 52.2 52.4 C 60 53.5, 68 55.8, 76 53.8 C 82.5 52.2, 87.5 51.8, 92.5 52.8"
          fill="none"
          stroke="url(#flow-478)"
          strokeWidth="1.4"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-478"
          style={playStyle(running, { animationDelay: '0.55s' })}
        />
        <path
          d="M 62 50 C 68.5 47, 75 43.2, 78.5 45.2 C 81.2 46.8, 80.5 49.5, 78 50.2"
          fill="none"
          stroke="#9B87FF"
          strokeWidth="1.15"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-478"
          style={playStyle(running, { animationDelay: '1.1s' })}
        />
        <path
          d="M 63 54.5 C 67 57.5, 66.5 62.2, 62.8 61.5 C 60.5 61, 60.2 58.6, 62 57.8"
          fill="none"
          stroke="#7B61FF"
          strokeWidth="1.05"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-478"
          style={playStyle(running, { animationDelay: '1.5s' })}
        />
        {[
          { cx: 70, cy: 44.5, r: 0.7, delay: '0.3s' },
          { cx: 83, cy: 44.2, r: 0.9, delay: '0.9s' },
          { cx: 74, cy: 59.5, r: 0.65, delay: '1.4s' },
          { cx: 87.5, cy: 56.2, r: 0.75, delay: '2.0s' },
        ].map((d, i) => (
          <circle
            key={i}
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill="#8D78FF"
            className="svg-dot-drift"
            style={playStyle(running, { animationDelay: d.delay })}
          />
        ))}
      </svg>
    );
  }

  if (id === 'bibir-mengerucut') {
    return (
      <svg
        className="breath-svg breath-svg-front"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="flow-bibir" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F28C5E" stopOpacity="0.2" />
            <stop offset="40%" stopColor="#F28C5E" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#F8B495" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <path
          d="M 55.8 52.3 C 64 50.8, 71 54.5, 80.5 54.8 C 86.2 55, 90.2 53.5, 93.2 51.8"
          fill="none"
          stroke="url(#flow-bibir)"
          strokeWidth="1.9"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-bibir"
          style={playStyle(running)}
        />
        <path
          d="M 56.8 53.4 C 63 53.5, 69 56.5, 76.5 57"
          fill="none"
          stroke="url(#flow-bibir)"
          strokeWidth="1.0"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-bibir"
          style={playStyle(running, { animationDelay: '0.45s' })}
        />
        {[
          { cx: 69, cy: 49.5, r: 0.65, delay: '0.1s' },
          { cx: 83.5, cy: 50.2, r: 0.75, delay: '0.9s' },
          { cx: 76.5, cy: 59.5, r: 0.8, delay: '1.5s' },
        ].map((d, i) => (
          <circle
            key={i}
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill="#F28C5E"
            className="svg-dot-drift"
            style={playStyle(running, { animationDelay: d.delay })}
          />
        ))}
      </svg>
    );
  }

  if (id === 'seimbang') {
    return (
      <svg
        className="breath-svg breath-svg-front"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="flow-seimbang" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38B2AC" stopOpacity="0.15" />
            <stop offset="40%" stopColor="#38B2AC" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#7AD8D3" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        {/* Aliran atas simetris */}
        <path
          d="M 53.5 50.2 C 62 52.2, 68.5 47.8, 76 44 C 82.5 40.8, 89 41.2, 93.8 44.8"
          fill="none"
          stroke="url(#flow-seimbang)"
          strokeWidth="1.95"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-seimbang"
          style={playStyle(running)}
        />
        <path
          d="M 58 48.2 C 64 46.8, 69 43, 66.5 40.2 C 65 38.6, 62.5 40.2, 63.2 42.2"
          fill="none"
          stroke="#59C6C0"
          strokeWidth="1.05"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-seimbang"
          style={playStyle(running, { animationDelay: '0.4s' })}
        />
        {/* Aliran bawah simetris */}
        <path
          d="M 53.5 54.4 C 62 52.4, 68.5 56.8, 76 60.6 C 82.5 63.8, 89 63.4, 93.8 59.8"
          fill="none"
          stroke="url(#flow-seimbang)"
          strokeWidth="1.95"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-seimbang"
          style={playStyle(running)}
        />
        <path
          d="M 58 56.4 C 64 57.8, 69 61.6, 66.5 64.4 C 65 66, 62.5 64.4, 63.2 62.4"
          fill="none"
          stroke="#59C6C0"
          strokeWidth="1.05"
          strokeLinecap="round"
          pathLength={100}
          className="svg-flow-line svg-flow-seimbang"
          style={playStyle(running, { animationDelay: '0.4s' })}
        />
        {[
          { cx: 74, cy: 40.2, r: 0.95, delay: '0.1s' },
          { cx: 83, cy: 46.5, r: 0.7, delay: '0.8s' },
          { cx: 74, cy: 64.4, r: 0.95, delay: '0.1s' },
          { cx: 83, cy: 58.1, r: 0.7, delay: '0.8s' },
        ].map((d, i) => (
          <circle
            key={i}
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill="#38B2AC"
            className="svg-dot-drift"
            style={playStyle(running, { animationDelay: d.delay })}
          />
        ))}
      </svg>
    );
  }

  return null;
}
