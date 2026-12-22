// SlideSmoke: asap lembut untuk ilustrasi slide (figur profil menghadap kanan).
// Semua koordinat dalam ruang 1024x1024 yang sama dengan gambar. Pemanggil mengatur
// ctx.setTransform(lebarCanvas / 1024, 0, 0, lebarCanvas / 1024, 0, 0) sebelum draw().
// Tidak bergantung pada breathSmoke.ts. Waktu bergantung pada dt, bukan frame rate.

export type SlidePhase = 'INHALE' | 'HOLD_IN' | 'EXHALE' | 'HOLD_OUT';
export type OutPort = 'mouth' | 'nose';
export type Pt = { x: number; y: number };
type Canvas = HTMLCanvasElement;

const MAX = 150;
const SPRITE = 96;
const SPRITES = 5;

// Penyetelan asap hidung (koordinat ruang 1024). Ubah angka di sini untuk menyetel.
const NOSE_OUT = {
  dx: -24,      // geser dari ujung hidung: negatif = ke belakang (arah wajah)
  dy: 22,       // geser ke bawah: positif = turun ke lubang hidung
  angle: 0.5,   // sudut hembus (radian, ke bawah-depan). 0.5 = sekitar 29 derajat
  spread: 0.14, // sebaran sudut +/-
  speedMin: 170, speedRange: 120,
  rate: 26,     // partikel per detik (mulut tetap 34)
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function makeSprite(seed: number, color: string, create: () => Canvas): Canvas {
  const c = create();
  c.width = c.height = SPRITE;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(SPRITE, SPRITE);
  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c2 = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
  };
  const fbm = (x: number, y: number) =>
    noise(x, y) * 0.5 + noise(x * 2, y * 2) * 0.3 + noise(x * 4, y * 4) * 0.2;
  const n = SPRITE * SPRITE;
  let a = new Float32Array(n);
  let b = new Float32Array(n);
  for (let y = 0; y < SPRITE; y++) {
    for (let x = 0; x < SPRITE; x++) {
      const nx = x / SPRITE, ny = y / SPRITE;
      const dist = Math.hypot(
        nx - 0.5 + (fbm(nx * 3, ny * 3) - 0.5) * 0.55,
        ny - 0.5 + (fbm(nx * 3 + 7, ny * 3) - 0.5) * 0.55
      ) * 2;
      const edge = Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.5) * 2);
      a[y * SPRITE + x] = Math.min(1, Math.max(0, 1 - dist) * (0.4 + fbm(nx * 6, ny * 6)) * 1.35 * Math.min(1, edge * 3));
    }
  }
  const R = 5, win = 2 * R + 1;
  const pass = (from: Float32Array, to: Float32Array, horizontal: boolean) => {
    for (let y = 0; y < SPRITE; y++) {
      for (let x = 0; x < SPRITE; x++) {
        let s = 0;
        for (let k = -R; k <= R; k++) {
          const xx = horizontal ? Math.min(SPRITE - 1, Math.max(0, x + k)) : x;
          const yy = horizontal ? y : Math.min(SPRITE - 1, Math.max(0, y + k));
          s += from[yy * SPRITE + xx];
        }
        to[y * SPRITE + x] = s / win;
      }
    }
  };
  for (let it = 0; it < 2; it++) { pass(a, b, true); pass(b, a, false); }
  for (let i = 0; i < n; i++) {
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = Math.min(1, a[i] * 1.6) * 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  return c;
}

type Puff = {
  kind: 0 | 1;           // 0 = keluar, 1 = masuk
  x: number; y: number; vx: number; vy: number;
  sx: number; sy: number;
  t: number; dur: number;
  size: number; size0: number; size1: number;
  peak: number; rot: number; spin: number;
  stretch: number; sprite: number; ph: number; amp: number;
};

export class SlideSmoke {
  private sprites: Canvas[] = [];
  private puffs: Puff[] = [];
  private pool: Puff[] = [];
  private rnd = rng(20261222);
  private debt = 0;
  private time = 0;
  private phase: SlidePhase | null = null;
  private create: () => Canvas;

  constructor(colors: string[], create: () => Canvas = () => document.createElement('canvas')) {
    this.create = create;
    this.setTheme(colors);
  }

  /** Warna asap, mis. ['#6aa6ee', '#a9ccf5']. */
  setTheme(colors: string[]) {
    const list = colors.length ? colors : ['#9bbcf0'];
    this.sprites = [];
    for (let i = 0; i < SPRITES; i++) this.sprites.push(makeSprite(i + 3, list[i % list.length], this.create));
  }

  clear() {
    for (const p of this.puffs) this.pool.push(p);
    this.puffs.length = 0;
    this.debt = 0;
    this.phase = null;
  }

  private take(): Puff {
    return this.pool.pop() ?? ({} as Puff);
  }

  update(
    dt: number,
    phase: SlidePhase,
    phaseSec: number,
    nose: Pt,
    out: Pt,
    port: OutPort = 'mouth'
  ) {
    dt = Math.min(Math.max(dt, 0), 0.05);
    this.time += dt;
    if (phase !== this.phase) { this.phase = phase; this.debt = 0; }
    const r = this.rnd;
    const dur = Math.max(0.6, phaseSec);

    if (phase === 'EXHALE') {
      const viaNose = port === 'nose';
      // laju spawn: bentuk aliran terasa sama untuk hembus 4, 6, atau 8 detik
      this.debt += dt * ((viaNose ? NOSE_OUT.rate : 34) / Math.max(0.8, dur / 5));
      while (this.debt >= 1) {
        this.debt -= 1;
        if (this.puffs.length >= MAX) break;
        const p = this.take();
        const ox = viaNose ? nose.x + NOSE_OUT.dx : out.x;
        const oy = viaNose ? nose.y + NOSE_OUT.dy : out.y;
        const ang = viaNose
          ? NOSE_OUT.angle + (r() - 0.5) * 2 * NOSE_OUT.spread
          : (r() - 0.6) * 0.1;
        const sp = viaNose ? NOSE_OUT.speedMin + r() * NOSE_OUT.speedRange : 225 + r() * 150;
        p.kind = 0;
        p.x = ox + (r() - 0.5) * 6; p.y = oy + (r() - 0.5) * 6;
        p.vx = Math.cos(ang) * sp; p.vy = Math.sin(ang) * sp;
        p.sx = p.x; p.sy = p.y;
        p.t = 0; p.dur = 2.4 + r() * 1.4;
        p.size0 = viaNose ? 14 + r() * 12 : 22 + r() * 18;
        p.size1 = viaNose ? 95 + r() * 85 : 130 + r() * 110;
        p.size = p.size0;
        p.peak = viaNose ? 0.24 + r() * 0.14 : 0.26 + r() * 0.16;
        p.rot = r() * 6.28; p.spin = (r() - 0.5) * 0.5;
        p.stretch = 1.25 + r() * 0.5;
        p.sprite = Math.floor(r() * SPRITES);
        p.ph = r() * 6.28; p.amp = (viaNose ? 14 : 20) + r() * 30;
        this.puffs.push(p);
      }
    } else if (phase === 'INHALE') {
      this.debt += dt * (22 / Math.max(0.8, dur / 4));
      while (this.debt >= 1) {
        this.debt -= 1;
        if (this.puffs.length >= MAX) break;
        const p = this.take();
        const a = (r() - 0.5) * 1.5;        // kerucut lebar ke kanan hidung
        const d = 240 + r() * 190;
        p.kind = 1;
        p.sx = nose.x + Math.cos(a) * d; p.sy = nose.y + Math.sin(a) * d * 0.7;
        p.x = p.sx; p.y = p.sy; p.vx = 0; p.vy = 0;
        p.t = 0; p.dur = 1.15 + r() * 0.6;
        p.size0 = 96 + r() * 54; p.size1 = 26; p.size = p.size0;
        p.peak = 0.26 + r() * 0.14;
        p.rot = r() * 6.28; p.spin = (r() - 0.5) * 0.6;
        p.stretch = 1.2; p.sprite = Math.floor(r() * SPRITES);
        p.ph = r() * 6.28; p.amp = 14 + r() * 18;
        this.puffs.push(p);
      }
    } else {
      this.debt = 0; // Tahan: tidak ada asap baru, sisa memudar sendiri
    }

    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.t += dt / p.dur;
      p.rot += p.spin * dt;
      if (p.t >= 1) {
        this.pool.push(p);
        this.puffs[i] = this.puffs[this.puffs.length - 1];
        this.puffs.pop();
        continue;
      }
      if (p.kind === 0) {
        p.vx *= Math.exp(-0.62 * dt);
        // naik pelan seiring usia + goyangan lembut, tanpa pola sama antar partikel
        p.vy += (-22 * p.t + Math.sin(this.time * 1.7 + p.ph) * p.amp) * dt;
        p.vy *= Math.exp(-0.35 * dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
        const e = 1 - Math.pow(1 - p.t, 2);
        p.size = p.size0 + (p.size1 - p.size0) * e;
      } else {
        const e = p.t * p.t * (3 - 2 * p.t);
        const swirl = Math.sin(p.t * 7 + p.ph) * p.amp * (1 - e);
        p.x = p.sx + (nose.x + 8 - p.sx) * e;
        p.y = p.sy + (nose.y - p.sy) * e + swirl;
        p.size = p.size0 + (p.size1 - p.size0) * e;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.puffs.length === 0) return;
    ctx.save();
    for (const p of this.puffs) {
      const fadeIn = Math.min(1, p.t * (p.kind === 0 ? 8 : 3.5));
      const fadeOut = p.kind === 0
        ? Math.pow(1 - p.t, 1.3)
        : Math.sin(Math.PI * Math.min(1, p.t * 1.04));
      const alpha = p.peak * fadeIn * fadeOut;
      if (alpha < 0.004) continue;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.save();
      ctx.translate(p.x, p.y);
      // memanjang searah gerak untuk kesan aliran (hembus), bulat untuk tarikan
      const ang = p.kind === 0 ? Math.atan2(p.vy, p.vx) : p.rot;
      ctx.rotate(ang);
      const s = Math.max(2, p.size);
      const w = s * (p.kind === 0 ? p.stretch : 1);
      ctx.drawImage(this.sprites[p.sprite], -w / 2, -s / 2, w, s);
      ctx.restore();
    }
    ctx.restore();
  }
}
