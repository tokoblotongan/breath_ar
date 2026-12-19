import type { FaceData } from './useFaceTracking';

interface StarParticle {
  baseX: number;
  baseY: number;
  angle: number;
  orbit: number;
  size: number;
  delay: number;
  age: number;
  life: number;
  rot: number;
  spin: number;
}

let starSprite: HTMLCanvasElement | null = null;

function getStarSprite(): HTMLCanvasElement {
  if (starSprite) return starSprite;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const outer = size * 0.42;
  const inner = outer * 0.45;

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, outer);
  grad.addColorStop(0, 'rgba(255,255,240,1)');
  grad.addColorStop(0.5, 'rgba(255,238,170,0.95)');
  grad.addColorStop(1, 'rgba(255,215,100,0.6)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  starSprite = c;
  return c;
}

export class StarBurst {
  private particles: StarParticle[] = [];
  private elapsed = 0;
  private active = false;
  private duration = 3.5;

  start(face: FaceData): void {
    this.particles = [];
    this.elapsed = 0;
    this.active = true;

    const count = 18 + Math.floor(Math.random() * 6); // 18-23
    const w = Math.max(40, face.width);

    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const orbitX = face.crown.x + side * w * (0.15 + Math.random() * 0.75);
      const orbitY = face.crown.y + (Math.random() - 0.35) * w * 0.65;
      this.particles.push({
        baseX: orbitX,
        baseY: Math.max(10, orbitY),
        angle: Math.random() * Math.PI * 2,
        orbit: w * (0.04 + Math.random() * 0.08),
        size: w * (0.08 + Math.random() * 0.1),
        delay: Math.random() * 1.1,
        age: 0,
        life: 2.6 + Math.random() * 0.9,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.4,
      });
    }
  }

  update(dt: number): void {
    if (!this.active) return;
    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.active = false;
      this.particles = [];
      return;
    }
    for (const p of this.particles) {
      if (this.elapsed >= p.delay) {
        p.age += dt;
        p.rot += p.spin * dt;
        p.angle += dt * 0.7;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.active || this.particles.length === 0) return;
    const sprite = getStarSprite();
    ctx.save();
    for (const p of this.particles) {
      if (this.elapsed < p.delay) continue;
      if (p.age >= p.life) continue;
      const t = p.age / p.life;
      // fade in cepat, fade out halus
      const fadeIn = Math.min(1, p.age / 0.25);
      const fadeOut = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
      const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
      if (alpha <= 0.01) continue;

      const x = p.baseX + Math.cos(p.angle) * p.orbit;
      const y = p.baseY + Math.sin(p.angle) * p.orbit * 0.6;
      const s = p.size * (0.7 + 0.3 * fadeIn);

      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.drawImage(sprite, -s / 2, -s / 2, s, s);
      ctx.restore();
    }
    ctx.restore();
  }

  clear(): void {
    this.active = false;
    this.particles = [];
    this.elapsed = 0;
  }
}
