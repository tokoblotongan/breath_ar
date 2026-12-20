import { useSyncExternalStore } from 'react';

export const FREE_IDS: readonly string[] = ['santai'];
export const PRICE_LABEL = 'Rp19.000';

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
