import { useSyncExternalStore } from 'react';

export const FREE_IDS: readonly string[] = ['santai', 'perut']; // 'perut' hanya tampil di mode uji
export const PRICE_LABEL = 'Rp19.000';

export type SlideFx = 'pita' | 'asap';
export const DEFAULT_SLIDE_FX: SlideFx = 'asap';
const SLIDE_FX_KEY = 'nj.slideFx';

const KEY = 'napas_pro_unlocked';

type Listener = () => void;
const listeners = new Set<Listener>();

function emit(): void {
  for (const l of listeners) l();
}

export function isPro(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setPro(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // abaikan
  }
  emit();
}

export function canUse(techniqueId: string): boolean {
  return FREE_IDS.includes(techniqueId) || isPro();
}

/** Untuk sekarang hanya pesan; belum ada pembayaran nyata. */
export function startPurchase(): string {
  // TODO: integrasi pembayaran (verifikasi di server).
  return 'notAvailable';
}

function subscribe(cb: Listener): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): boolean {
  return isPro();
}

export function usePro(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// === SlideFx ===
const slideListeners = new Set<() => void>();

function emitSlideFx(): void {
  for (const l of slideListeners) l();
}

export function loadSlideFx(): SlideFx {
  try {
    const raw = localStorage.getItem(SLIDE_FX_KEY);
    if (raw === 'pita' || raw === 'asap') return raw;
  } catch {
    // abaikan
  }
  return DEFAULT_SLIDE_FX;
}

export function saveSlideFx(fx: SlideFx): void {
  try {
    localStorage.setItem(SLIDE_FX_KEY, fx);
  } catch {
    // abaikan
  }
  emitSlideFx();
}

export function useSlideFx(): [SlideFx, (fx: SlideFx) => void] {
  const fx = useSyncExternalStore(
    (cb) => {
      slideListeners.add(cb);
      return () => slideListeners.delete(cb);
    },
    loadSlideFx,
    () => DEFAULT_SLIDE_FX
  );
  return [fx, saveSlideFx];
}
