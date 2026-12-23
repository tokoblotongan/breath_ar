// Asap sirkulasi napas untuk canvas 2D. Semua posisi dalam piksel canvas.
export type Point = { x: number; y: number };
export type Phase = 'IDLE' | 'INHALE' | 'HOLD_IN' | 'EXHALE' | 'HOLD_OUT';
export type Exit = 'mouth' | 'nose' | 'any';
export type BreathInput = {
  phase: Phase;
  phaseSec: number;            // lama fase sekarang (detik)
  face: {
    crown: Point; noseL: Point; noseR: Point; mouth: Point; chin: Point;
    width: number;             // jarak titik 234 ke 454
  } | null;
  mouthOpen: boolean;
  exit: Exit;                  // dari teknik napas yang dipilih
};

type State = 'pool' | 'inhale' | 'exhale';
type P = {
  state: State; x: number; y: number; vx: number; vy: number;
  sx: number; sy: number; t: number; dur: number;
  slot: number; rad: number; rot: number; spin: number; sprite: number;
  size: number; alpha: number; side: number; fromNose: boolean;
};
type Canvas = HTMLCanvasElement;

const COUNT = 80;
const SIZE = 96;

function makeSprite(seed: number, color: string, create: () => Canvas): Canvas {
  const c = create(); c.width = c.height = SIZE;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(SIZE, SIZE);
  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c2 = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
  };
  const fbm = (x: number, y: number) =>
    noise(x, y) * 0.5 + noise(x * 2, y * 2) * 0.3 + noise(x * 4, y * 4) * 0.2;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const nx = x / SIZE, ny = y / SIZE;
    const dist = Math.hypot(nx - 0.5 + (fbm(nx * 4, ny * 4) - 0.5) * 0.35,
      ny - 0.5 + (fbm(nx * 4 + 7, ny * 4) - 0.5) * 0.35) * 2;
    const edge = Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.5) * 2);
    const a = Math.max(0, 1 - dist) * (0.35 + fbm(nx * 7, ny * 7)) * 1.4 * Math.min(1, edge * 3);
    const i = (y * SIZE + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.min(1, a) * 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color; ctx.fillRect(0, 0, SIZE, SIZE);
  return c;
}

export class BreathSmoke {
  private sprites: Canvas[] = [];
  private parts: P[] = [];
  private time = 0;
  private phase: Phase = 'IDLE';
  private debt = 0;
  private releaseRate = 0;
  private made = 0;
  /** true pada tema Awan: awan parkir diganti CloudCrown. */
  hidePool = false;
  private input: BreathInput | null = null;
  private create: () => Canvas;

  constructor(colors: string[] = ['#eef2f7'], create: () => Canvas = () => document.createElement('canvas')) {
    this.create = create;
    this.setTheme(colors);
  }

  /** Ganti warna, misalnya ['#8fd3ff', '#d6f1ff']. */
  setTheme(colors: string[]) {
    this.sprites = [];
    for (let i = 0; i < 6; i++) this.sprites.push(makeSprite(i + 1, colors[i % colors.length], this.create));
  }

  clear() { this.parts = []; this.phase = 'IDLE'; }

  // Tempat parkir awan: satu busur rapi sedikit di atas kepala.
  private slotPos(p: P): Point {
    const f = this.input!.face!;
    const W = f.width;
    const a = p.slot + Math.sin(this.time * 0.6 + p.rot) * 0.035;
    return {
      x: f.crown.x + Math.cos(a) * W * (0.72 + p.rad),
      y: Math.max(W * 0.12, f.crown.y - W * 0.14 + Math.sin(a) * W * (0.3 + p.rad)),
    };
  }

  // Urutan rasio emas: posisi tersebar rata, tanpa celah atau gumpalan.
  private nextSlot() { return (this.made++ * 0.618034) % 1; }

  private make(state: State, x: number, y: number): P {
    return {
      state, x, y, vx: 0, vy: 0, sx: x, sy: y, t: 0, dur: 1,
      slot: Math.PI * (1.12 + 0.76 * this.nextSlot()), rad: (Math.random() - 0.5) * 0.09,
      rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.8,
      sprite: Math.floor(Math.random() * 6), size: 0, alpha: 0,
      side: Math.random() < 0.5 ? -1 : 1, fromNose: false,
    };
  }

  update(dt: number, input: BreathInput) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.input = input;
    const f = input.face;
    if (!f) return;
    const W = f.width;

    if (input.phase !== this.phase) {
      this.phase = input.phase;
      this.debt = 0;
      const pooled = this.parts.filter((p) => p.state === 'pool').length;
      if (input.phase === 'INHALE') {
        while (this.parts.filter((p) => p.state === 'pool').length < COUNT) {
          const p = this.make('pool', f.crown.x, f.crown.y);
          Object.assign(p, this.slotPos(p));
          this.parts.push(p);
        }
        this.releaseRate = Math.max(pooled, COUNT) / Math.max(0.5, input.phaseSec * 0.7);
      }
    }

    if (input.phase === 'INHALE') {
      this.debt += dt * this.releaseRate;
      for (const p of this.parts) {
        if (this.debt < 1) break;
        if (p.state !== 'pool') continue;
        this.debt -= 1;
        p.state = 'inhale'; p.t = 0; p.sx = p.x; p.sy = p.y;
        p.dur = Math.min(1.3, Math.max(0.4, input.phaseSec * 0.3));
      }
    }

    if (input.phase === 'EXHALE') {
      const viaMouth = input.exit === 'mouth' || (input.exit === 'any' && input.mouthOpen);
      this.debt += dt * (COUNT / Math.max(0.5, input.phaseSec * 0.8));
      while (this.debt >= 1) {
        this.debt -= 1;
        if (this.parts.length >= COUNT + 30) break;
        const side = Math.random() < 0.5 ? -1 : 1;
        const from = viaMouth ? f.mouth : side < 0 ? f.noseL : f.noseR;
        const p = this.make('exhale', from.x, from.y);
        p.side = side; p.fromNose = !viaMouth;
        const spread = viaMouth ? (Math.random() - 0.5) * 1.3 : side * 0.45 + (Math.random() - 0.5) * 0.2;
        const speed = W * (viaMouth ? 0.9 + Math.random() * 0.7 : 0.8 + Math.random() * 0.3);
        p.vx = Math.sin(spread) * speed; p.vy = Math.cos(spread) * speed;
        this.parts.push(p);
      }
    }

    for (const p of this.parts) {
      p.rot += p.spin * dt;
      if (p.state === 'pool') {
        const to = this.slotPos(p), k = 1 - Math.exp(-3 * dt);
        p.x += (to.x - p.x) * k; p.y += (to.y - p.y) * k;
        p.size += (W * 0.28 - p.size) * k; p.alpha += (0.26 - p.alpha) * k;
      } else if (p.state === 'inhale') {
        p.t += dt / p.dur;
        const t = Math.min(1, p.t), e = t * t * (3 - 2 * t);
        const n = p.side < 0 ? f.noseL : f.noseR;
        // Kurva dari awan, turun lewat depan dahi, masuk ke lubang hidung.
        const cx = n.x + p.side * W * 0.3, cy = n.y - W * 0.35;
        p.x = (1 - e) * (1 - e) * p.sx + 2 * (1 - e) * e * cx + e * e * n.x;
        p.y = (1 - e) * (1 - e) * p.sy + 2 * (1 - e) * e * cy + e * e * n.y;
        p.size = W * (0.34 * (1 - e) + 0.05);
        p.alpha = 0.3 + 0.35 * Math.sin(Math.PI * e);
      } else {
        p.t += dt;
        if (p.t < 0.7) {
          const drag = Math.exp(-1.8 * dt);
          p.vx *= drag; p.vy *= drag;
        } else {
          // Melengkung keluar dari wajah, naik, lalu menuju awan.
          const to = this.slotPos(p);
          const outX = f.crown.x + p.side * W * 0.85;
          const tx = p.y > f.mouth.y - W * 0.6 ? outX : to.x;
          const ty = p.y > f.mouth.y - W * 0.6 ? f.crown.y + W * 0.4 : to.y;
          const d = Math.hypot(tx - p.x, ty - p.y) || 1;
          const k = 1 - Math.exp(-2.5 * dt), speed = W * 1.3;
          p.vx += (((tx - p.x) / d) * speed - p.vx) * k;
          p.vy += (((ty - p.y) / d) * speed - p.vy) * k;
          if (Math.hypot(to.x - p.x, to.y - p.y) < W * 0.2 || p.t > 4) p.state = 'pool';
        }
        p.x += p.vx * dt + Math.sin(this.time * 3 + p.rot) * W * 0.08 * dt;
        p.y += p.vy * dt;
        const start = p.fromNose ? 0.09 : 0.14;
        p.size = W * Math.min(0.42, start + p.t * (p.fromNose ? 0.2 : 0.3));
        p.alpha = Math.min(1, p.t * 8) * (p.t < 1 ? 0.55 - p.t * 0.2 : 0.35);
      }
    }
    this.parts = this.parts.filter((p) => !(p.state === 'inhale' && p.t >= 1));
  }

  draw(ctx: CanvasRenderingContext2D) {
    const input = this.input;
    if (!input?.face) return;
    ctx.save();
    for (const p of this.parts) {
      if (this.hidePool && p.state === 'pool') continue;
      ctx.globalAlpha = p.alpha;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(this.sprites[p.sprite], -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
    // Cincin tenang di dada saat menahan napas.
    if (input.phase === 'HOLD_IN') {
      const { chin, width } = input.face;
      const y = Math.min(ctx.canvas.height - width * 0.3, chin.y + width * 0.6);
      const beat = (this.time % 1);
      ctx.strokeStyle = '#bfe4ff';
      for (let i = 0; i < 2; i++) {
        const k = (beat + i * 0.5) % 1;
        ctx.globalAlpha = 0.6 * (1 - k); ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(chin.x, y, width * (0.2 + k * 0.45), width * (0.08 + k * 0.18), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}