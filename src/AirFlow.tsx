import type { CSSProperties } from 'react';

export type AirVariant = 'wide' | 'long' | 'pursed';

interface Props {
  /** titik awal (hidung/mulut) dalam satuan viewBox 1024 */
  x: number;
  y: number;
  color: string;        // warna aksen
  tint?: string;        // warna lebih muda untuk pita dalam
  variant?: AirVariant;
  /** 'out' = keluar dari titik; 'in' = ditarik ke titik */
  mode: 'out' | 'in';
  /** jendela fase dalam persen siklus (0-100). Abaikan jika still. */
  start?: number;
  end?: number;
  /** nama unik untuk keyframes */
  uid: string;
  running?: boolean;
  /** gambar diam (tanpa animasi), untuk pratinjau */
  still?: boolean;
}

// Bentuk dasar dalam koordinat lokal: titik (0,0) = hidung/mulut, aliran ke +x.
const RIBBON_UP =
  'M0 -4C60 -70 160 -110 260 -78C320 -58 380 -76 410 -130C396 -64 350 -12 270 -30C170 -52 80 -6 0 -4Z';
const RIBBON_DOWN =
  'M0 4C60 70 160 110 260 78C320 58 380 76 410 130C396 64 350 12 270 30C170 52 80 6 0 4Z';
const LEAF_UP = 'M80 -22C160 -62 250 -42 330 -88C292 -30 190 -22 80 -22Z';
const LEAF_DOWN = 'M80 22C160 62 250 42 330 88C292 30 190 22 80 22Z';
const CURL_UP = 'M410 -130C430 -158 408 -186 380 -172';
const CURL_DOWN = 'M410 130C430 158 408 186 380 172';

export default function AirFlow({
  x, y, color, tint, variant = 'wide', mode, start = 0, end = 100,
  uid, running = true, still = false,
}: Props) {
  const light = tint ?? color;
  const sx = variant === 'long' ? 1.18 : variant === 'pursed' ? 0.8 : 1;
  const sy = variant === 'pursed' ? 0.42 : 1;
  const name = `af-${uid}-${mode}`;
  const base = `translate(${x}px, ${y}px)`;
  const span = Math.max(end - start, 0.1);
  const fadeIn = start + span * 0.18;
  const fadeOut = end - span * 0.22;

  const css = still
    ? ''
    : mode === 'out'
    ? `@keyframes ${name}{
        0%,${start}%{opacity:0;transform:${base} scale(${0.2 * sx},${0.7 * sy})}
        ${fadeIn}%{opacity:1}
        ${fadeOut}%{opacity:1}
        ${end}%{opacity:0;transform:${base} scale(${1.08 * sx},${sy})}
        100%{opacity:0;transform:${base} scale(${1.08 * sx},${sy})}
      }`
    : `@keyframes ${name}{
        0%,${start}%{opacity:0;transform:${base} translateX(${70 * sx}px) scale(${1.1 * sx},${sy})}
        ${fadeIn}%{opacity:1}
        ${fadeOut}%{opacity:1}
        ${end}%{opacity:0;transform:${base} translateX(0px) scale(${0.5 * sx},${0.8 * sy})}
        100%{opacity:0;transform:${base} translateX(0px) scale(${0.5 * sx},${0.8 * sy})}
      }`;

  const groupStyle: CSSProperties = still
    ? {}
    : {
        transform: `${base} scale(${sx},${sy})`,
        opacity: 0,
        animationName: name,
        animationTimingFunction: 'ease-in-out',
        animationIterationCount: 'infinite',
        animationPlayState: running ? 'running' : 'paused',
      };
  // durasi siklus diberikan lewat CSS variable --cycle dari induk
  (groupStyle as Record<string, string>).animationDuration = 'var(--cycle, 10s)';

  return (
    <g
      style={groupStyle}
      transform={still ? `translate(${x} ${y}) scale(${sx} ${sy})` : undefined}
    >
      {!still && <style>{css}</style>}
      <path d={RIBBON_UP} fill={color} opacity="0.92" />
      <path d={RIBBON_DOWN} fill={color} opacity="0.92" />
      <path d={LEAF_UP} fill={light} opacity="0.75" />
      <path d={LEAF_DOWN} fill={light} opacity="0.75" />
      <path d={CURL_UP} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" />
      <path d={CURL_DOWN} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" />
      <circle cx="330" cy="-130" r="9" fill={color} />
      <circle cx="372" cy="-148" r="5" fill={color} opacity="0.8" />
      <circle cx="276" cy="-116" r="4" fill={light} />
      <circle cx="330" cy="130" r="9" fill={color} />
      <circle cx="372" cy="148" r="5" fill={color} opacity="0.8" />
      <circle cx="276" cy="116" r="4" fill={light} />
    </g>
  );
}
