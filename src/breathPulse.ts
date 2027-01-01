// Panel kaca berisi garis napas, di depan dada. Posisi dalam piksel canvas.
// Canvas dicerminkan lewat CSS, jadi isi panel digambar terbalik agar terbaca normal.
// Tanpa filter/blur supaya tetap ringan.
import type { BreathInput, Phase } from './breathSmoke';
import type { Durations } from './techniques';
import { tx } from './locales';

const SAMPLES = 72;
const ease = (p: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, p))) / 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

interface Puff { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number }

export class BreathPulse {
  private rgb: [number, number, number];
  private glass = 0.55; // 0 = samar, 1 = tajam
  private cycle: Durations = { INHALE: 4, HOLD_IN: 2, EXHALE: 6, HOLD_OUT: 0 };
  private phase: Phase = 'IDLE';
  private elapsed = 0; // detik di fase sekarang
  private time = 0;
  private alpha = 0;
  private placed = false;
  private lost = 0; // detik sejak wajah hilang
  private puffed = false;
  private puffs: Puff[] = [];
  // posisi dan kecepatan pegas (membuat panel terasa hidup saat kepala bergeser)
  private x = 0; private y = 0; private vx = 0; private vy = 0;
  private w = 0; private tilt = 0;
  private ripple = 0;
  private viewW = 0; private viewH = 0; private frameW = 0; private frameH = 0;

  constructor(accent: string) {
    this.rgb = hexRgb(accent);
  }

  setAccent(accent: string) {
    this.rgb = hexRgb(accent);
  }

  setGlass(value: number) {
    this.glass = clamp(value, 0, 1);
  }

  setCycle(cycle: Durations) {
    this.cycle = cycle;
  }

  /** Ukuran canvas dan ukuran tampilannya di layar (video dipotong object-fit: cover). */
  setFrame(width: number, height: number, shownW: number, shownH: number) {
    this.frameW = width;
    this.frameH = height;
    const ratio = shownW > 0 && shownH > 0 ? shownW / shownH : 0.75;
    this.viewW = Math.min(width, height * ratio);
    this.viewH = Math.min(height, width / ratio);
  }

  reset() {
    this.phase = 'IDLE';
    this.elapsed = 0;
    this.alpha = 0;
    this.placed = false;
    this.ripple = 0;
    this.lost = 0;
    this.puffs = [];
  }

  update(dt: number, input: BreathInput) {
    const step = Math.min(dt, 0.05);
    this.time += step;
    if (input.phase !== this.phase) {
      this.phase = input.phase;
      this.elapsed = 0;
    } else {
      this.elapsed += dt;
    }

    for (const p of this.puffs) {
      p.age += step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.r *= 1 + step * 0.9;
    }
    this.puffs = this.puffs.filter((p) => p.age < p.life);

    const face = input.face;
    if (!face) {
      this.lost += step;
      // tunggu sebentar agar tidak berkedip bila deteksi putus sesaat
      if (this.lost > 0.25) {
        if (!this.puffed && this.placed && this.alpha > 0.5) this.burst();
        this.puffed = true;
        this.alpha += (0 - this.alpha) * Math.min(1, step * 3.5);
      }
      return;
    }
    this.lost = 0;
    this.puffed = false;
    this.alpha += (1 - this.alpha) * Math.min(1, step * 3.5);

    const viewLeft = (this.frameW - this.viewW) / 2;
    const viewBottom = (this.frameH + this.viewH) / 2;
    const limit = viewBottom - this.viewH * 0.09;

    let w = Math.min(this.viewW * 0.88, Math.max(face.width * 1.9, this.viewW * 0.6));
    let top = face.chin.y + face.width * 0.45;
    if (top + w * 0.5 > limit) {
      w = Math.max(w * 0.72, (limit - top) * 2);
      w = Math.min(w, this.viewW * 0.88);
      top = Math.min(top, limit - w * 0.5);
    }
    const tx = clamp(face.chin.x, viewLeft + w / 2, viewLeft + this.viewW - w / 2);
    // turunkan setengah tinggi panel, tetap di atas tulisan peringatan
    const h = w * 0.5;
    const ty = Math.min(top + h * 0.5, limit - h) + h / 2;

    let dx = face.noseL.x - face.noseR.x;
    let dy = face.noseL.y - face.noseR.y;
    if (dx < 0) { dx = -dx; dy = -dy; }
    const tilt = clamp(Math.atan2(dy, dx) * 0.4, -0.12, 0.12);

    if (!this.placed) {
      this.placed = true;
      this.x = tx; this.y = ty; this.vx = 0; this.vy = 0;
      this.w = w; this.tilt = tilt;
      return;
    }
    this.vx += ((tx - this.x) * 90 - this.vx * 12) * step;
    this.vy += ((ty - this.y) * 90 - this.vy * 12) * step;
    this.x += this.vx * step;
    this.y += this.vy * step;
    this.w += (w - this.w) * Math.min(1, step * 6);
    this.tilt += (tilt - this.tilt) * Math.min(1, step * 6);

    // semakin cepat bergeser, semakin bergelombang; lalu tenang kembali
    const speed = Math.hypot(this.vx, this.vy) / Math.max(1, this.w);
    this.ripple = Math.max(this.ripple * Math.exp(-step * 2.5), Math.min(1, speed * 1.6));
  }

  /** Panel buyar menjadi gumpalan asap. */
  private burst() {
    const h = this.w * 0.5;
    for (let i = 0; i < 16; i++) {
      this.puffs.push({
        x: this.x + (Math.random() - 0.5) * this.w * 0.9,
        y: this.y + (Math.random() - 0.5) * h * 0.8,
        vx: (Math.random() - 0.5) * this.w * 0.16,
        vy: -this.w * (0.06 + Math.random() * 0.14),
        r: this.w * (0.08 + Math.random() * 0.07),
        age: 0,
        life: 1 + Math.random() * 0.7,
      });
    }
  }

  private color(a: number, mix = 0): string {
    const [r, g, b] = this.rgb.map((v) => Math.round(v + (255 - v) * mix));
    return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`;
  }

  /** Tinggi kurva (0..1) pada detik ke-t dalam satu putaran. */
  private level(t: number): number {
    const c = this.cycle;
    if (t < c.INHALE) return ease(t / c.INHALE);
    t -= c.INHALE;
    if (t < c.HOLD_IN) return 1;
    t -= c.HOLD_IN;
    if (t < c.EXHALE) return 1 - ease(t / c.EXHALE);
    return 0;
  }

  private now(): number | null {
    const c = this.cycle;
    if (this.phase === 'INHALE') return Math.min(this.elapsed, c.INHALE);
    if (this.phase === 'HOLD_IN') return c.INHALE + Math.min(this.elapsed, c.HOLD_IN);
    if (this.phase === 'EXHALE') return c.INHALE + c.HOLD_IN + Math.min(this.elapsed, c.EXHALE);
    if (this.phase === 'HOLD_OUT')
      return c.INHALE + c.HOLD_IN + c.EXHALE + Math.min(this.elapsed, c.HOLD_OUT);
    return null;
  }

  draw(ctx: CanvasRenderingContext2D) {
    this.drawPuffs(ctx);
    if (!this.placed || this.alpha < 0.02) return;

    const w = this.w;
    const h = w * 0.5;
    const unit = w / 300;
    const g = this.glass;
    const c = this.cycle;
    const total = c.INHALE + c.HOLD_IN + c.EXHALE + c.HOLD_OUT || 1;
    const pad = w * 0.07;
    const span = w - pad * 2;
    const base = h * 0.08; // dasar kurva
    const amp = h * 0.42;
    const xAt = (t: number) => -span / 2 + (t / total) * span;
    const yAt = (f: number) => {
      const edge = Math.sin(Math.PI * f);
      const wave =
        Math.sin(f * 17 - this.time * 9) * this.ripple * amp * 0.22 * edge +
        Math.sin(f * 9 - this.time * 2.2) * amp * 0.025 * edge;
      return base - this.level(f * total) * amp + wave;
    };
    const trace = (to: number) => {
      ctx.beginPath();
      const n = Math.max(1, Math.ceil(SAMPLES * to));
      for (let i = 0; i <= n; i++) {
        const f = (to * i) / n;
        if (i === 0) ctx.moveTo(xAt(f * total), yAt(f));
        else ctx.lineTo(xAt(f * total), yAt(f));
      }
    };

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);
    ctx.scale(-1, 1);
    const grow = 1 + (1 - this.alpha) * 0.08; // sedikit mengembang saat memudar
    ctx.scale(grow, grow);
    ctx.globalAlpha = this.alpha * (0.45 + 0.55 * g);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // ---- kaca ----
    const box = () => {
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 18 * unit);
    };
    box();
    const fill = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    fill.addColorStop(0, this.color(0.08 + 0.34 * g, 0.55));
    fill.addColorStop(0.45, this.color(0.04 + 0.22 * g, 0.2));
    fill.addColorStop(1, this.color(0.07 + 0.3 * g));
    ctx.fillStyle = fill;
    ctx.fill();

    // kilau miring di permukaan
    ctx.save();
    box();
    ctx.clip();
    const sheen = ctx.createLinearGradient(-w * 0.35, -h / 2, w * 0.05, h / 2);
    sheen.addColorStop(0.3, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, `rgba(255,255,255,${0.05 + 0.13 * g})`);
    sheen.addColorStop(0.7, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();

    // tepi kaca: cahaya warna lalu garis putih tipis
    box();
    ctx.strokeStyle = this.color(0.12 + 0.25 * g);
    ctx.lineWidth = 7 * unit;
    ctx.stroke();
    ctx.strokeStyle = this.color(0.35 + 0.55 * g, 0.65);
    ctx.lineWidth = 1.5 * unit;
    ctx.stroke();

    // ---- pembatas dan label fase ----
    const parts: [Phase, string, number][] = [
      ['INHALE', tx('TARIK', 'IN'), c.INHALE],
      ['HOLD_IN', tx('TAHAN', 'HOLD'), c.HOLD_IN],
      ['EXHALE', tx('HEMBUS', 'OUT'), c.EXHALE],
      ['HOLD_OUT', tx('TAHAN', 'HOLD'), c.HOLD_OUT],
    ];
    const used = parts.filter((p) => p[2] > 0);
    // lebar kolom label sama rata agar tidak bertumpuk
    const col = span / Math.max(1, used.length);
    let start = 0;
    used.forEach(([phase, name, sec], i) => {
      if (start > 0) {
        ctx.beginPath();
        ctx.moveTo(xAt(start), -h * 0.38);
        ctx.lineTo(xAt(start), base + h * 0.04);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = unit;
        ctx.stroke();
      }
      start += sec;
      const on = this.phase === phase;
      const cx = -span / 2 + col * (i + 0.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.65)';
      ctx.font = `600 ${13 * unit}px sans-serif`;
      ctx.fillText(name, cx, h * 0.23);
      ctx.font = `700 ${(on ? 20 : 17) * unit}px sans-serif`;
      ctx.fillText(`${sec}s`, cx, h * 0.36);
    });

    // ---- garis napas ----
    trace(1);
    ctx.strokeStyle = this.color(0.3);
    ctx.lineWidth = 9 * unit;
    ctx.stroke();
    ctx.strokeStyle = this.color(0.95, 0.45);
    ctx.lineWidth = 2.5 * unit;
    ctx.stroke();

    const t = this.now();
    if (t !== null) {
      const f = Math.min(1, t / total);
      trace(f);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * unit;
      ctx.stroke();

      const px = xAt(t);
      const py = yAt(f);
      const moving = this.phase === 'INHALE' || this.phase === 'EXHALE';
      const beat = moving ? 0 : Math.sin(this.time * 2.4) * 0.14;
      const radius = (5 + this.level(t) * 3) * unit * (1 + beat);
      const halo = ctx.createRadialGradient(px, py, 0, px, py, radius * 4);
      halo.addColorStop(0, this.color(0.9, 0.2));
      halo.addColorStop(1, this.color(0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, radius * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPuffs(ctx: CanvasRenderingContext2D) {
    for (const p of this.puffs) {
      const a = 0.3 * (1 - p.age / p.life) * (0.45 + 0.55 * this.glass);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, this.color(a, 0.5));
      g.addColorStop(1, this.color(0, 0.5));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
