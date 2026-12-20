import id from './id.json';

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
  const found = lookup(id as unknown as Dict, key);
  let out = typeof found === 'string' ? found : key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return out;
}

export function tList(key: string): string[] {
  const found = lookup(id as unknown as Dict, key);
  if (Array.isArray(found)) return found.map((x) => String(x));
  return [];
}

export function tObj<T = unknown>(key: string): T | undefined {
  const found = lookup(id as unknown as Dict, key);
  if (found && typeof found === 'object') return found as T;
  return undefined;
}

export default t;
