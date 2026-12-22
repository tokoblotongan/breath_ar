// Asap Halus: varian visual dari BreathSmoke. Siklus, awan parkir, tema, dan Awan
// semua sama persis. Hanya gambar partikel (sprite) yang dilembutkan.
// Tidak mengubah src/breathSmoke.ts.
import { BreathSmoke } from './breathSmoke';

type Canvas = HTMLCanvasElement;

/** Lembutkan satu sprite: blur kotak 2 lintasan pada kanal alpha + kurva alpha lebih halus. */
function soften(src: Canvas, radius: number, gamma: number, peak: number): Canvas {
  const w = src.width, h = src.height;
  const ctx = src.getContext('2d')!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const n = w * h;
  let a = new Float32Array(n);
  let b = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = d[i * 4 + 3] / 255;

  const pass = (from: Float32Array, to: Float32Array, horizontal: boolean) => {
    const r = radius, win = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let k = -r; k <= r; k++) {
          const xx = horizontal ? Math.min(w - 1, Math.max(0, x + k)) : x;
          const yy = horizontal ? y : Math.min(h - 1, Math.max(0, y + k));
          sum += from[yy * w + xx];
        }
        to[y * w + x] = sum / win;
      }
    }
  };
  for (let it = 0; it < 2; it++) {
    pass(a, b, true); pass(b, a, false);
  }
  for (let i = 0; i < n; i++) {
    // kurva halus: puncak diturunkan, tepi memudar panjang
    const v = Math.pow(Math.min(1, a[i] * 1.25), gamma) * peak;
    d[i * 4 + 3] = Math.min(255, Math.max(0, v * 255));
  }
  ctx.putImageData(img, 0, 0);
  return src;
}

export class BreathSmokeSoft extends BreathSmoke {
  setTheme(colors: string[]) {
    super.setTheme(colors);
    // `sprites` private di TypeScript tetapi ada saat runtime; hanya sprite yang diganti.
    const sprites = (this as unknown as { sprites: Canvas[] }).sprites;
    for (let i = 0; i < sprites.length; i++) soften(sprites[i], 9, 1.0, 0.85);
  }
}
