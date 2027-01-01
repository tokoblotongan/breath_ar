import id from './id.json';
import en from './en.json';

export type Lang = 'id' | 'en';
const LANG_KEY = 'nj.lang';

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'id' || saved === 'en') return saved;
  } catch {
    // abaikan
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'id';
  return nav.startsWith('id') || nav.startsWith('ms') ? 'id' : 'en';
}

export const lang: Lang = detectLang();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

/** Teks pendek dua bahasa langsung di tempat pemakaian. */
export const tx = (indonesia: string, english: string): string => (lang === 'en' ? english : indonesia);

/** Simpan bahasa lalu muat ulang, supaya semua teks ikut berganti. */
export function changeLang(next: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // abaikan
  }
  window.location.reload();
}

const dict = (lang === 'en' ? en : id) as unknown as Dict;

type Dict = Record<string, unknown>;

function lookup(dict: Dict, path: string): unknown {
  const parts = path.split('.');
  let cur: unknown = dict;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in (cur as Dict)) {
      cur = (cur as Dict)[p];
    } else {
      return undefined;
    }
  }
  return cur;
}

export function t(key: string, params?: Record<string, string | number>): string {
  const found = lookup(dict, key);
  let out = typeof found === 'string' ? found : key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return out;
}

export function tList(key: string): string[] {
  const found = lookup(dict, key);
  if (Array.isArray(found)) return found.map((x) => String(x));
  return [];
}

export function tObj<T = unknown>(key: string): T | undefined {
  const found = lookup(dict, key);
  if (found && typeof found === 'object') return found as T;
  return undefined;
}

export default t;
