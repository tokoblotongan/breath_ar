// Menyiapkan mesin WASM dan model wajah di folder public/ agar dilayani dari
// domain aplikasi sendiri (bisa disimpan untuk mode offline).
// Dipanggil otomatis oleh vite.config.ts saat build/dev. Hasilnya tidak di-commit.
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const WASM_SRC = 'node_modules/@mediapipe/tasks-vision/wasm';
const WASM_DST = 'public/mediapipe/wasm';
// forVisionTasks(url, true) memakai varian "module" dengan SIMD.
const WASM_FILES = ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm'];
const MODEL_DST = 'public/models/face_landmarker.task';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export async function siapkanMediapipe(root) {
  const at = (p) => path.join(root, p);
  mkdirSync(at(WASM_DST), { recursive: true });
  for (const f of WASM_FILES) cpSync(at(`${WASM_SRC}/${f}`), at(`${WASM_DST}/${f}`));

  const model = at(MODEL_DST);
  if (existsSync(model) && statSync(model).size > 1_000_000) return;
  console.log('[mediapipe] mengunduh model wajah...');
  const res = await fetch(MODEL_URL);
  const data = res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  // Gagalkan build daripada menerbitkan aplikasi tanpa model (versi lama tetap online).
  if (!data || data.length < 1_000_000) {
    throw new Error(`[mediapipe] gagal mengunduh model wajah (HTTP ${res.status})`);
  }
  mkdirSync(path.dirname(model), { recursive: true });
  writeFileSync(model, data);
  console.log(`[mediapipe] model tersimpan (${(data.length / 1048576).toFixed(1)} MB)`);
}
