import { useEffect, useRef } from 'react';
import './perut.css';

/** Urutan sama dengan layar kamera: tarik 5, tahan 3, hembus 5 (detik). */
const TARIK = 5;
const TAHAN = 3;
const HEMBUS = 5;
const SIKLUS = TARIK + TAHAN + HEMBUS;

// Koordinat mengikuti gambar public/illustrations/perut.webp (800 x 800)
const X = 399;
const HIDUNG_Y = 212;
const ATAS = 322;
const BAWAH = 502;
const PUSAR_Y = 526;
const PENDEK = 0.15;

const JUMLAH = 15; // butir aliran per lubang hidung
const BIRU = [79, 184, 240];
const EMAS = [255, 213, 119];

const halus = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

const bezier = (a: number, b: number, c: number, t: number) =>
  (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;

function gambar(svg: SVGSVGElement, detik: number): void {
  const s = detik % SIKLUS;
  const tarik = s < TARIK;
  const tahan = !tarik && s < TARIK + TAHAN;
  const lewat = tarik ? s : tahan ? s - TARIK : s - TARIK - TAHAN;

  // Aliran udara: masuk hidung saat tarik, keluar saat hembus, tidak ada saat tahan
  svg.querySelectorAll<SVGCircleElement>('.butir').forEach((el) => {
    const sisi = Number(el.dataset.sisi);
    const i = Number(el.dataset.i);
    let alpha = 0;
    if (!tahan) {
      const lama = tarik ? TARIK : HEMBUS;
      const tempuh = 1.6;
      const u = (lewat - (i * tempuh) / JUMLAH) / tempuh;
      if (u >= 0) {
        const t = u % 1;
        const hidungX = X + sisi * 9;
        const luarX = X + sisi * (tarik ? 132 : 112);
        const luarY = tarik ? 262 : 300;
        const k = tarik ? 1 - halus(t) : t; // 0 = di hidung, 1 = di luar
        el.setAttribute('cx', String(bezier(hidungX, X + sisi * 48, luarX, k)));
        el.setAttribute('cy', String(bezier(HIDUNG_Y, HIDUNG_Y + 44, luarY, k)));
        el.setAttribute('r', String(7 + 17 * k));
        const ujung = Math.min(1, (lama - lewat) / 0.5);
        alpha = Math.sin(Math.PI * Math.min(0.97, t * 0.9 + 0.05)) * ujung;
      }
    }
    el.setAttribute('opacity', String(alpha));
  });

  // Panah: biru pendek saat tarik, kuning dan memanjang saat tahan, memendek saat hembus
  let panjang = PENDEK;
  let kuning = 0;
  if (tahan) {
    kuning = halus((lewat - 0.4) / 0.8);
    panjang = PENDEK + (1 - PENDEK) * halus((lewat - 0.6) / (TAHAN - 0.6));
  } else if (!tarik) {
    const maju = halus(lewat / HEMBUS);
    panjang = 1 - (1 - PENDEK) * maju;
    kuning = 1 - maju;
  }
  const ujung = ATAS + (BAWAH - ATAS) * panjang;
  const warna = `rgb(${BIRU.map((c, i) => Math.round(c + (EMAS[i] - c) * kuning)).join(',')})`;
  const panah = svg.querySelector('.panah');
  panah?.setAttribute('d', `M${X - 7} ${ATAS}H${X + 7}V${ujung - 22}H${X + 24}L${X} ${ujung + 6}L${X - 24} ${ujung - 22}H${X - 7}Z`);
  panah?.setAttribute('fill', warna);

  // Perut: cahaya membesar saat panah sampai, cincin berdenyut di pusar
  const isi = (panjang - PENDEK) / (1 - PENDEK);
  const cahaya = svg.querySelector('.cahaya');
  cahaya?.setAttribute('r', String(30 + 48 * isi));
  cahaya?.setAttribute('opacity', String(0.25 + 0.65 * isi));
  const cincin = svg.querySelector('.cincin');
  const denyut = tahan && panjang > 0.9 ? lewat % 1 : -1;
  cincin?.setAttribute('r', String(18 + 44 * Math.max(0, denyut)));
  cincin?.setAttribute('opacity', denyut < 0 ? '0' : String(1 - denyut));
}

/** Ilustrasi Napas Perut: duduk bersila dengan aliran napas dan panah ke pusar. */
export default function PerutArt({ running }: { running: boolean }) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    if (!running) {
      gambar(svg, TARIK + TAHAN - 0.2); // diam: panah sudah sampai di pusar
      return;
    }
    const mulai = performance.now();
    let raf = 0;
    const jalan = (kini: number) => {
      gambar(svg, Math.max(0, (kini - mulai) / 1000));
      raf = requestAnimationFrame(jalan);
    };
    raf = requestAnimationFrame(jalan);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  return (
    <svg ref={ref} className="perut-art" viewBox="50 55 700 700" aria-hidden="true">
      <defs>
        <radialGradient id="perut-udara">
          <stop offset="0%" stopColor="#4fb8f0" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#7fcdf5" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#b9e4fb" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="perut-cahaya">
          <stop offset="0%" stopColor="#ffe3a1" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffd577" stopOpacity="0" />
        </radialGradient>
      </defs>
      <image href="/illustrations/perut.webp" width="800" height="800" />
      <circle className="cahaya" cx={X} cy={PUSAR_Y} r="30" fill="url(#perut-cahaya)" />
      <circle className="cincin" cx={X} cy={PUSAR_Y} r="18" fill="none" stroke="#ffd577" strokeWidth="5" opacity="0" />
      <circle cx={X} cy={PUSAR_Y} r="8" fill="#5e3f5c" stroke="#fff" strokeWidth="3" />
      <path className="panah" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      {[-1, 1].map((sisi) =>
        Array.from({ length: JUMLAH }, (_, i) => (
          <circle key={`${sisi}-${i}`} className="butir" data-sisi={sisi} data-i={i} fill="url(#perut-udara)" opacity="0" />
        ))
      )}
    </svg>
  );
}
