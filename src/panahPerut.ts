import type { BreathInput, Phase } from './breathSmoke';

const EMAS = '#ffd577';

/** Panah dari bawah dagu ke arah pusar: memanjang saat tarik, berdenyut saat tahan, naik memudar saat hembus. */
export function gambarPanahPerut(
  ctx: CanvasRenderingContext2D,
  face: NonNullable<BreathInput['face']>,
  batasBawah: number,
  phase: Phase,
  phaseSec: number,
  sisa: number
): void {
  if (phase === 'IDLE' || phaseSec <= 0) return;
  const maju = Math.min(1, Math.max(0, 1 - sisa / phaseSec));
  const w = face.width;
  const x = face.chin.x;
  let atas = face.chin.y + w * 0.35;
  const bawah = Math.min(atas + w * 1.6, batasBawah);
  atas = Math.min(atas, bawah - w * 0.7); // wajah terlalu rendah: tetap terlihat
  const panjang = phase === 'INHALE' ? 0.15 + 0.85 * maju : phase === 'EXHALE' ? 1 - 0.85 * maju : 1;
  const ujung = atas + (bawah - atas) * panjang;
  const kepala = w * 0.17;

  ctx.save();
  ctx.globalAlpha = phase === 'EXHALE' ? 0.95 - 0.7 * maju : 0.95;
  ctx.fillStyle = EMAS;
  ctx.strokeStyle = EMAS;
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

  if (phase === 'HOLD_IN' || phase === 'HOLD_OUT') {
    const denyut = (phaseSec - sisa) % 1;
    ctx.globalAlpha = 1 - denyut;
    ctx.lineWidth = w * 0.035;
    ctx.beginPath();
    ctx.arc(x, bawah + w * 0.12, w * (0.1 + 0.28 * denyut), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
