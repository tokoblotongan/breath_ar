// Awan kumulus di atas kepala dengan aura cahaya. Semua posisi dalam piksel canvas.
import type { BreathInput, Phase } from './breathSmoke';

export type Mood = 'cerah' | 'ungu' | 'biru';
type RGB = [number, number, number];
type Canvas = HTMLCanvasElement;

export const MOODS: Record<Mood, { light: RGB; shade: RGB; aura: RGB; stream: string[] }> = {
  cerah: { light: [255, 253, 246], shade: [226, 170, 104], aura: [255, 208, 100], stream: ['#fff3d6', '#ffffff'] },
  ungu: { light: [252, 246, 255], shade: [142, 104, 196], aura: [172, 108, 255], stream: ['#d9c2ff', '#f6efff'] },
  biru: { light: [246, 252, 255], shade: [96, 140, 204], aura: [80, 176, 255], stream: ['#b8e0ff', '#eef8ff'] },
};

const CW = 384, CH = 224;
// x, y, jari-jari (koordinat gambar awan)
const BALLS = [
  [78, 148, 46], [130, 120, 58], [196, 96, 70], [262, 118, 60], [312, 148, 46],
  [150, 156, 52], [214, 152, 62], [268, 162, 44], [110, 162, 40], [172, 82, 42], [232, 84, 38],
];

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number) =>
  noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08;

function render(mood: Mood, create: () => Canvas): Canvas {
  const { light, shade } = MOODS[mood];
  const height = new Float32Array(CW * CH);
  const cover = new Float32Array(CW * CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const wx = x + (fbm(x / 34, y / 34) - 0.5) * 30;
    const wy = y + (fbm(x / 34 + 9, y / 34 + 4) - 0.5) * 30;
    let sum = 0, edge = -99;
    for (const [bx, by, r] of BALLS) {
      const d2 = (wx - bx) ** 2 + (wy - by) ** 2;
      edge = Math.max(edge, r - Math.sqrt(d2));
      if (d2 < r * r) sum += Math.exp(Math.sqrt(r * r - d2) / 9);
    }
    const i = y * CW + x;
    height[i] = (sum > 0 ? Math.log(sum) * 9 : 0) + fbm(x / 26, y / 26) * 11;
    cover[i] = edge;
  }
  const c = create(); c.width = CW; c.height = CH;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(CW, CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = y * CW + x;
    const nx = height[y * CW + Math.max(0, x - 5)] - height[y * CW + Math.min(CW - 1, x + 5)];
    const ny = height[Math.max(0, y - 5) * CW + x] - height[Math.min(CH - 1, y + 5) * CW + x];
    const len = Math.hypot(nx, ny, 13);
    const lit = Math.max(0, (nx * -0.35 + ny * -0.75 + 13 * 0.56) / len);
    const under = Math.min(1, Math.max(0, (y - 105) / 90));
    const t = Math.min(1, Math.max(0, 0.28 + lit * 0.95 - under * 0.55));
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = shade[k] + (light[k] - shade[k]) * t;
    const soft = Math.min(1, Math.max(0, (cover[i] + (fbm(x / 9, y / 9) - 0.5) * 22 + 2) / 16));
    const border = Math.min(1, Math.min(x, y, CW - x, CH - y) / 12);
    img.data[i * 4 + 3] = soft * border * 250;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export class CloudCrown {
  private mood: Mood;
  private image: Canvas;
  private level = 1;       // 1 = penuh, mengecil saat dihirup
  private time = 0;
  private phase: Phase = 'IDLE';
  private x = 0; private y = 0; private w = 0;
  private visible = false;
  private create: () => Canvas;

  constructor(mood: Mood = 'cerah', create: () => Canvas = () => document.createElement('canvas')) {
    this.create = create;
    this.mood = mood;
    this.image = render(mood, create);
  }

  setMood(mood: Mood) {
    if (mood === this.mood) return;
    this.mood = mood;
    this.image = render(mood, this.create);
  }

  update(dt: number, input: BreathInput) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.phase = input.phase;
    const target = input.phase === 'INHALE' || input.phase === 'HOLD_IN' ? 0.68 : 1;
    const rate = input.phase === 'INHALE' || input.phase === 'EXHALE' ? 2.2 / Math.max(1, input.phaseSec) : 1.5;
    this.level += (target - this.level) * (1 - Math.exp(-rate * dt));
    const f = input.face;
    if (!f) { this.visible = false; return; }

    // Alas awan sedikit di atas rambut; diperkecil jika ruang di atas sempit.
    const bottom = f.crown.y - f.width * 0.1;
    const wanted = f.width * 1.55;
    const room = Math.max(f.width * 0.45, bottom - 2);
    const w = Math.min(wanted, room * (CW / CH) * 1.12);
    const k = this.visible ? 1 - Math.exp(-10 * dt) : 1;
    this.x += (f.crown.x - this.x) * k;
    this.y += (bottom - this.y) * k;
    this.w += (w - this.w) * k;
    this.visible = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.visible) return;
    const [r, g, b] = MOODS[this.mood].aura;
    const breathe = 1 + Math.sin(this.time * 1.4) * 0.018;
    const w = this.w * (0.78 + 0.22 * this.level) * breathe;
    const h = w * (CH / CW);
    const cx = this.x + Math.sin(this.time * 0.5) * this.w * 0.015;
    const cy = this.y - h * 0.4;

    ctx.save();
    // Aura lembut di belakang awan
    const R = this.w * (0.8 + 0.06 * Math.sin(this.time * 1.4));
    const glow = ctx.createRadialGradient(cx, cy, this.w * 0.15, cx, cy, R);
    glow.addColorStop(0, `rgba(${r},${g},${b},0.55)`);
    glow.addColorStop(0.55, `rgba(${r},${g},${b},0.22)`);
    glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Berkas sinar pelan untuk suasana cerah
    if (this.mood === 'cerah') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 1.3 + h * 0.3); // sinar tidak menimpa wajah
      ctx.clip();
      ctx.translate(cx, cy);
      ctx.rotate(this.time * 0.08);
      ctx.fillStyle = `rgba(${r},${g},${b},0.13)`;
      for (let i = 0; i < 10; i++) {
        ctx.rotate(Math.PI / 5);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(R * 1.15, -R * 0.09);
        ctx.lineTo(R * 1.15, R * 0.09);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.globalAlpha = 0.8 + 0.2 * this.level;
    ctx.drawImage(this.image, cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
  }
}