import type { BreathInput, Phase } from './breathSmoke';

const BIRU = [92, 192, 255];
const EMAS = [255, 213, 119];
const PENDEK = 0.15;

const halus = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

/**
 * Panah dari bawah dagu ke arah pusar, satu langkah demi satu langkah:
 * tarik = pendek biru (diam), tahan = berubah kuning lalu memanjang,
 * hembus = memendek pelan dan kembali biru.
 */
export function gambarPanahPerut(
  ctx: CanvasRenderingContext2D,
  face: NonNullable<BreathInput['face']>,
  batasBawah: number,
  phase: Phase,
  phaseSec: number,
  sisa: number
): void {
  if (phase === 'IDLE' || phaseSec <= 0) return;
  const lewat = Math.max(0, phaseSec - sisa);
  let panjang = PENDEK;
  let kuning = 0;
  if (phase === 'HOLD_IN') {
    kuning = halus((lewat - 0.4) / 0.8); // mulai setelah aliran di hidung memudar
    panjang = PENDEK + (1 - PENDEK) * halus((lewat - 0.6) / (phaseSec - 0.6));
  } else if (phase === 'EXHALE') {
    const maju = halus(lewat / phaseSec);
    panjang = 1 - (1 - PENDEK) * maju;
    kuning = 1 - maju;
  }

  const w = face.width;
  const x = face.chin.x;
  let atas = face.chin.y + w * 0.35;
  const bawah = Math.min(atas + w * 1.6, batasBawah);
  atas = Math.min(atas, bawah - w * 0.7); // wajah terlalu rendah: tetap terlihat
  const ujung = atas + (bawah - atas) * panjang;
  const kepala = w * 0.17;
  const warna = `rgb(${BIRU.map((c, i) => Math.round(c + (EMAS[i] - c) * kuning)).join(',')})`;

  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = warna;
  ctx.strokeStyle = warna;
  ctx.lineCap = 'round';
  ctx.lineWidth = w * 0.06;
  ctx.beginPath();
  ctx.moveTo(x, atas);
  ctx.lineTo(x, Math.max(atas, ujung - kepala));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - kepala, ujung - kepala);
  ctx.lineTo(x, ujung);
  ctx.lineTo(x + kepala, ujung - kepala);
  ctx.closePath();
  ctx.fill();

  // Denyut di ujung setelah panah sampai
  if (phase === 'HOLD_IN' && panjang > 0.9) {
    const denyut = lewat % 1;
    ctx.globalAlpha = 1 - denyut;
    ctx.lineWidth = w * 0.035;
    ctx.beginPath();
    ctx.arc(x, bawah + w * 0.12, w * (0.1 + 0.28 * denyut), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
