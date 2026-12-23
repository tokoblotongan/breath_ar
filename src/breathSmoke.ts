// Dua alur alternatif untuk asap kamera (dipakai untuk uji banding di mode debug):
//   'slide' (B): tarik masuk ke hidung, hembus keluar lalu memudar. Tidak ada kumpulan asap.
//   'dada'  (C): hembus turun dan berkumpul tipis di depan dada, lalu dihirup dari sana.
// Alur A (siklus ke atas kepala) tetap di breathSmoke.ts dan tidak diubah.
import { BreathSmoke, type BreathInput, type Phase, type Point } from './breathSmoke';
import { BreathSmokeSoft } from './breathSmokeSoft';

export type AltFlow = 'slide' | 'dada';

type State = 'in' | 'out' | 'pool';
type P = {
  state: State; x: number; y: number; vx: number; vy: number;
  sx: number; sy: number; t: number; dur: number;
  size: number; size0: number; size1: number; alpha: number; peak: number;
  rot: number; spin: number; sprite: number; side: number;
  ux: number; uy: number; toPool: boolean;
};

const MAX = 120;
const POOL = 40;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class BreathSmokeFlow extends BreathSmoke {
  private flow: AltFlow;
  private soft: boolean;
  private list: P[] = [];
  private clock = 0;
  private cur: Phase = 'IDLE';
  private owed = 0;
  private rate = 0;
  private last: BreathInput | null = null;
  private viewH = 0;

  constructor(flow: AltFlow, soft: boolean, colors: string[]) {
    super(colors);
    this.flow = flow;
    this.soft = soft;
    if (soft) this.setTheme(colors);
  }

  setTheme(colors: string[]) {
    super.setTheme(colors);
    // Saat dipanggil dari constructor induk, `soft` belum diisi.
    if (this.soft) {
      const donor = new BreathSmokeSoft(colors) as unknown as { sprites: HTMLCanvasElement[] };
      (this as unknown as { sprites: HTMLCanvasElement[] }).sprites = donor.sprites;
    }
  }

  clear() {
    super.clear();
    if (this.list) this.list = [];
    this.cur = 'IDLE';
    this.owed = 0;
  }

  /** Titik kumpul di depan dada, dijaga tetap di atas tulisan bagian bawah layar. */
  private chest(): Point {
    const f = this.last!.face!;
    const limit = this.viewH > 0 ? this.viewH * 0.78 : Infinity;
    return {
      x: f.chin.x,
      y: Math.max(f.chin.y + f.width * 0.2, Math.min(f.chin.y + f.width * 0.6, limit)),
    };
  }

  private spawn(state: State, x: number, y: number): P {
    return {
      state, x, y, vx: 0, vy: 0, sx: x, sy: y, t: 0, dur: 1,
      size: 0, size0: 0, size1: 0, alpha: 0, peak: 0,
      rot: Math.random() * 6.28, spin: rand(-0.4, 0.4),
      sprite: Math.floor(Math.random() * 6), side: Math.random() < 0.5 ? -1 : 1,
      ux: rand(-1, 1), uy: rand(-1, 1), toPool: false,
    };
  }

  update(dt: number, input: BreathInput) {
    dt = Math.min(dt, 0.05);
    this.clock += dt;
    this.last = input;
    const f = input.face;
    if (!f) return;
    const W = f.width;
    const dada = this.flow === 'dada';
    const sec = Math.max(0.5, input.phaseSec);

    if (input.phase !== this.cur) {
      this.cur = input.phase;
      this.owed = 0;
      if (input.phase === 'INHALE' && dada) {
        // Siklus pertama: kumpulan belum ada, isi dulu (muncul perlahan saat naik).
        const c = this.chest();
        for (let n = this.list.filter((p) => p.state === 'pool').length; n < POOL; n++) {
          const p = this.spawn('pool', c.x, c.y);
          p.x = c.x + p.ux * W * 0.5;
          p.y = c.y + p.uy * W * 0.13;
          this.list.push(p);
        }
        const pooled = this.list.filter((p) => p.state === 'pool').length;
        this.rate = pooled / (sec * 0.65);
      }
    }

    if (input.phase === 'INHALE') {
      if (dada) {
        this.owed += dt * this.rate;
        for (const p of this.list) {
          if (this.owed < 1) break;
          if (p.state !== 'pool') continue;
          this.owed -= 1;
          p.state = 'in'; p.t = 0; p.sx = p.x; p.sy = p.y;
          p.dur = Math.min(1.4, Math.max(0.6, sec * 0.3));
          p.size0 = Math.max(p.size, W * 0.2);
          p.peak = 0.4;
        }
      } else {
        this.owed += dt * 24;
        while (this.owed >= 1) {
          this.owed -= 1;
          if (this.list.length >= MAX) break;
          // Lahir di sekitar bawah-samping hidung, lalu mengecil masuk ke lubang hidung.
          const side = Math.random() < 0.5 ? -1 : 1;
          const n = side < 0 ? f.noseL : f.noseR;
          const p = this.spawn('in', n.x + side * W * rand(0.12, 0.6), n.y + W * rand(0.12, 0.65));
          p.side = side;
          p.dur = rand(0.9, 1.3);
          p.size0 = W * rand(0.22, 0.34);
          p.peak = rand(0.28, 0.42);
          this.list.push(p);
        }
      }
    } else if (input.phase === 'EXHALE') {
      const viaMouth = input.exit === 'mouth' || (input.exit === 'any' && input.mouthOpen);
      this.owed += dt * (viaMouth ? 30 : 28);
      while (this.owed >= 1) {
        this.owed -= 1;
        if (this.list.length >= MAX) break;
        const side = Math.random() < 0.5 ? -1 : 1;
        const from = viaMouth ? f.mouth : side < 0 ? f.noseL : f.noseR;
        const p = this.spawn('out', from.x + rand(-0.015, 0.015) * W, from.y + (viaMouth ? 0 : W * 0.02));
        p.side = side;
        p.toPool = dada;
        if (viaMouth) {
          // Mulut: satu kerucut tebal dan lebar ke bawah-depan, jelas beda dari dua aliran hidung.
          const a = rand(-0.55, 0.55);
          const sp = W * rand(0.9, 1.5);
          p.vx = Math.sin(a) * sp;
          p.vy = Math.cos(a) * sp * 0.85;
          p.size0 = W * 0.16; p.size1 = W * rand(0.6, 0.85); p.peak = rand(0.45, 0.62);
        } else {
          // Hidung: dua aliran ke bawah, sedikit menyamping.
          const a = side * 0.4 + rand(-0.1, 0.1);
          const s = W * rand(0.8, 1.15);
          p.vx = Math.sin(a) * s;
          p.vy = Math.cos(a) * s;
          p.size0 = W * 0.09; p.size1 = W * rand(0.4, 0.54); p.peak = rand(0.42, 0.6);
        }
        p.dur = rand(1.8, 2.6);
        this.list.push(p);
      }
    }

    const c = dada ? this.chest() : null;
    for (const p of this.list) {
      p.rot += p.spin * dt;
      if (p.state === 'in') {
        p.t += dt / p.dur;
        const t = Math.min(1, p.t), e = t * t * (3 - 2 * t);
        const n = p.side < 0 ? f.noseL : f.noseR;
        // Lengkung lewat samping mulut supaya tidak menutupi bibir.
        const cx = dada ? n.x + p.side * W * 0.45 : n.x + p.side * W * 0.12;
        const cy = dada ? (p.sy + n.y) / 2 : n.y + W * 0.22;
        p.x = (1 - e) * (1 - e) * p.sx + 2 * (1 - e) * e * cx + e * e * n.x;
        p.y = (1 - e) * (1 - e) * p.sy + 2 * (1 - e) * e * cy + e * e * n.y;
        p.size = p.size0 * (1 - e) + W * 0.05 * e;
        p.alpha = p.peak * Math.min(1, t * 4) * (1 - e * e * e * 0.7);
      } else if (p.state === 'out') {
        p.t += dt / p.dur;
        const drag = Math.exp(-1.3 * dt);
        p.vx *= drag; p.vy *= drag;
        if (c && p.toPool && p.t > 0.3) {
          const tx = c.x + p.ux * W * 0.5, ty = c.y + p.uy * W * 0.13;
          const k = 1 - Math.exp(-2.6 * dt);
          p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
          if (Math.hypot(tx - p.x, ty - p.y) < W * 0.12) p.state = 'pool';
        }
        p.x += p.vx * dt + Math.sin(this.clock * 2.4 + p.rot) * W * 0.06 * dt;
        p.y += p.vy * dt;
        const t = Math.min(1, p.t);
        p.size = p.size0 + (p.size1 - p.size0) * (1 - (1 - t) * (1 - t));
        p.alpha = p.peak * Math.min(1, t * 9) * (p.toPool ? 1 - t * 0.5 : Math.pow(1 - t, 1.2));
      } else if (c) {
        const tx = c.x + p.ux * W * 0.5 + Math.sin(this.clock * 0.7 + p.rot) * W * 0.04;
        const ty = c.y + p.uy * W * 0.13;
        const k = 1 - Math.exp(-2.5 * dt);
        p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
        p.size += (W * 0.3 - p.size) * k;
        p.alpha += (0.13 - p.alpha) * k;
      }
    }

    // Buang partikel selesai; batasi isi kumpulan dada.
    let pooled = 0;
    this.list = this.list.filter((p) => {
      if (p.state === 'pool') return ++pooled <= POOL;
      return p.t < 1 || (p.state === 'out' && p.toPool && p.t < 3);
    });
  }

  draw(ctx: CanvasRenderingContext2D) {
    this.viewH = ctx.canvas.height;
    const input = this.last;
    if (!input?.face) return;
    const sprites = (this as unknown as { sprites: HTMLCanvasElement[] }).sprites;
    ctx.save();
    for (const p of this.list) {
      if (p.alpha < 0.004) continue;
      ctx.globalAlpha = Math.min(1, p.alpha);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(sprites[p.sprite], -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
    // Cincin tenang di dada saat menahan napas (sama seperti alur A).
    if (input.phase === 'HOLD_IN') {
      const { chin, width } = input.face;
      const y = Math.min(ctx.canvas.height - width * 0.3, chin.y + width * 0.6);
      const beat = this.clock % 1;
      ctx.strokeStyle = '#bfe4ff';
      for (let i = 0; i < 2; i++) {
        const k = (beat + i * 0.5) % 1;
        ctx.globalAlpha = 0.6 * (1 - k);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(chin.x, y, width * (0.2 + k * 0.45), width * (0.08 + k * 0.18), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
