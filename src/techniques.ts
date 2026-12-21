export type Exit = 'mouth' | 'nose' | 'any';

export interface Durations {
  INHALE: number;
  HOLD_IN: number;
  EXHALE: number;
  HOLD_OUT: number;
}

export interface Technique {
  id: string;
  name: string;
  pattern: string; // dihitung dari durations (buang nol di ujung)
  tagline: string;
  context: string;
  accent: string;
  hue: number;
  bg: string;
  tip: string;
  image?: string;
  rounds: number;
  exit: Exit;
  durations: Durations;
}

export const TECHNIQUES: Technique[] = [
  {
    id: 'santai',
    name: 'Santai',
    pattern: '4-2-6',
    tagline: 'Rileks & sebelum tidur',
    context: 'Rileks, cocok malam hari',
    accent: '#4A90E2',
    hue: 0,
    bg: '#EAF3FF',
    tip: 'Tarik pelan lewat hidung, hembus lebih panjang.',
    image: '/assets/aistudio/slide__01_OF_fe7d030e.png',
    rounds: 5,
    exit: 'any',
    durations: { INHALE: 4, HOLD_IN: 2, EXHALE: 6, HOLD_OUT: 0 },
  },
  {
    id: 'kotak',
    name: 'Kotak',
    pattern: '4-4-4-4',
    tagline: 'Fokus & reset saat tegang',
    context: 'Reset saat tegang',
    accent: '#5B9A8B',
    hue: 90,
    bg: '#ECF6F3',
    tip: 'Jaga ritme tetap rata di keempat fase.',
    image: '/assets/aistudio/slide__02_OF_05440b85.png',
    rounds: 5,
    exit: 'any',
    durations: { INHALE: 4, HOLD_IN: 4, EXHALE: 4, HOLD_OUT: 4 },
  },
  {
    id: '4-7-8',
    name: '4-7-8',
    pattern: '4-7-8',
    tagline: 'Persiapan tidur (pemula bertahap)',
    context: 'Santai malam hari, pemula bertahap',
    accent: '#7B61FF',
    hue: 50,
    bg: '#F2EEFF',
    tip: 'Mulai dengan 2–3 putaran dulu.',
    image: '/assets/aistudio/slide__03_OF_ab6146c7.png',
    rounds: 4,
    exit: 'mouth',
    durations: { INHALE: 4, HOLD_IN: 7, EXHALE: 8, HOLD_OUT: 0 },
  },
  {
    id: 'bibir-mengerucut',
    name: 'Bibir Mengerucut',
    pattern: '2-4',
    tagline: 'Hembus panjang & ringan',
    context: 'Hembus panjang & ringan',
    accent: '#F28C5E',
    hue: 150,
    bg: '#FFF3EC',
    tip: 'Hembus seperti meniup lilin, jangan dipaksa.',
    image: '/assets/aistudio/slide__04_OF_60242d44.png',
    rounds: 5,
    exit: 'mouth',
    durations: { INHALE: 2, HOLD_IN: 0, EXHALE: 4, HOLD_OUT: 0 },
  },
  {
    id: 'seimbang',
    name: 'Seimbang',
    pattern: '5-5',
    tagline: 'Fokus & menenangkan pikiran',
    context: 'Tenang & teratur',
    accent: '#38B2AC',
    hue: 120,
    bg: '#E6F7F6',
    tip: 'Tarik dan hembus sama panjang, nyaman saja.',
    image: '/assets/aistudio/slide__05_OF_5ff11245.png',
    rounds: 5,
    exit: 'any',
    durations: { INHALE: 5, HOLD_IN: 0, EXHALE: 5, HOLD_OUT: 0 },
  },
];

export function exitLabel(exit: Exit): string {
  if (exit === 'mouth') return 'mulut';
  if (exit === 'nose') return 'hidung';
  return 'mulut atau hidung';
}

export function techniqueById(id: string): Technique {
  return TECHNIQUES.find((t) => t.id === id) ?? TECHNIQUES[0];
}

export function techniqueMinutes(t: Technique): number {
  const d = t.durations;
  const perRound = d.INHALE + d.HOLD_IN + d.EXHALE + d.HOLD_OUT;
  const totalSec = perRound * t.rounds;
  return Math.max(1, Math.ceil(totalSec / 60));
}

/** Pola dari durations: buang fase nol di ujung. */
export function patternFromDurations(t: Technique): string {
  const arr = [
    t.durations.INHALE,
    t.durations.HOLD_IN,
    t.durations.EXHALE,
    t.durations.HOLD_OUT,
  ];
  while (arr.length > 1 && arr[arr.length - 1] === 0) arr.pop();
  return arr.join('-');
}

export interface SmokeTheme {
  id: string;
  name: string;
  colors: string[];
}

export const SMOKE_THEMES: SmokeTheme[] = [
  { id: 'putih', name: 'Putih', colors: ['#eef2f7'] },
  { id: 'biru', name: 'Biru', colors: ['#8fd3ff', '#d6f1ff'] },
  { id: 'emas', name: 'Emas', colors: ['#ffd577', '#fff0c2'] },
  { id: 'aurora', name: 'Aurora', colors: ['#7dffc4', '#8fd3ff', '#c7a6ff'] },
];
