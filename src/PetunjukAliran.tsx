import { tx } from './locales';

const KEY = 'nj.petunjuk';

export function petunjukSudahDilihat(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function tandaiPetunjukDilihat(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // abaikan
  }
}

/** Wajah kecil: mulut tertutup = aliran dari hidung, terbuka = dari mulut. */
function Wajah({ buka }: { buka: boolean }) {
  return (
    <svg width="52" height="52" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="24" cy="22" r="18" opacity="0.55" />
      <circle cx="17" cy="17" r="1.5" fill="currentColor" />
      <circle cx="31" cy="17" r="1.5" fill="currentColor" />
      <path d="M21 24q3 2.5 6 0" />
      {buka ? <ellipse cx="24" cy="32" rx="4" ry="3.5" /> : <path d="M19 31h10" />}
      {/* garis aliran */}
      {buka ? (
        <path d="M22 38q-3 4-1 8M26 38q3 4 1 8" stroke="#8fd3ff" strokeWidth="2.5" />
      ) : (
        <path d="M19 25q-7 2-11 8M29 25q7 2 11 8" stroke="#8fd3ff" strokeWidth="2.5" />
      )}
    </svg>
  );
}

export default function PetunjukAliran() {
  return (
    <div className="petunjuk-aliran">
      <div>
        <Wajah buka={false} />
        <span>{tx('Mulut tertutup: lewat hidung', 'Mouth closed: through nose')}</span>
      </div>
      <div>
        <Wajah buka />
        <span>{tx('Mulut terbuka: lewat mulut', 'Mouth open: through mouth')}</span>
      </div>
    </div>
  );
}
