import { tx } from './locales';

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

const DASAR: Technique[] = [
  {
    id: 'santai',
    name: tx('Santai', 'Relax'),
    pattern: '4-2-6',
    tagline: tx('Rileks & sebelum tidur', 'Unwind & before sleep'),
    context: tx('Rileks, cocok malam hari', 'Relaxing, good at night'),
    accent: '#4A90E2',
    hue: 0,
    bg: '#EAF3FF',
    tip: tx('Tarik pelan lewat hidung, hembus lebih panjang.', 'Breathe in gently through your nose, out for longer.'),
    image: '/illustrations/santai.webp',
    rounds: 5,
    exit: 'any',
    durations: { INHALE: 4, HOLD_IN: 2, EXHALE: 6, HOLD_OUT: 0 },
  },
  {
    id: 'kotak',
    name: tx('Kotak', 'Box'),
    pattern: '4-4-4-4',
    tagline: tx('Fokus & reset saat tegang', 'Focus & reset when tense'),
    context: tx('Reset saat tegang', 'Reset when tense'),
    accent: '#5B9A8B',
    hue: 90,
    bg: '#ECF6F3',
    tip: tx('Jaga ritme tetap rata di keempat fase.', 'Keep all four phases even.'),
    image: '/illustrations/kotak.webp',
    rounds: 5,
    exit: 'any',
    durations: { INHALE: 4, HOLD_IN: 4, EXHALE: 4, HOLD_OUT: 4 },
  },
  {
    id: '4-7-8',
    name: '4-7-8',
    pattern: '4-7-8',
    tagline: tx('Persiapan tidur (pemula bertahap)', 'Sleep prep (ease into it)'),
    context: tx('Santai malam hari, pemula bertahap', 'Evening calm, ease into it'),
    accent: '#7B61FF',
    hue: 50,
    bg: '#F2EEFF',
    tip: tx('Mulai dengan 2–3 putaran dulu.', 'Start with just 2–3 rounds.'),
    image: '/illustrations/4-7-8.webp',
    rounds: 4,
    exit: 'mouth',
    durations: { INHALE: 4, HOLD_IN: 7, EXHALE: 8, HOLD_OUT: 0 },
  },
  {
    id: 'bibir-mengerucut',
    name: tx('Bibir Mengerucut', 'Pursed Lips'),
    pattern: '2-4',
    tagline: tx('Hembus panjang & ringan', 'Long, light exhale'),
    context: tx('Hembus panjang & ringan', 'Long, light exhale'),
    accent: '#F28C5E',
    hue: 150,
    bg: '#FFF3EC',
    tip: tx('Hembus seperti meniup lilin, jangan dipaksa.', 'Blow as if at a candle, without forcing.'),
    image: '/illustrations/bibir-mengerucut.webp',
    rounds: 5,
    exit: 'mouth',
    durations: { INHALE: 2, HOLD_IN: 0, EXHALE: 4, HOLD_OUT: 0 },
  },
  {
    id: 'seimbang',
    name: tx('Seimbang', 'Balanced'),
    pattern: '5-5',
    tagline: tx('Fokus & menenangkan pikiran', 'Focus & quiet the mind'),
    context: tx('Tenang & teratur', 'Calm & regular'),
    accent: '#38B2AC',
    hue: 120,
    bg: '#E6F7F6',
    tip: tx('Tarik dan hembus sama panjang, nyaman saja.', 'Equal breaths in and out, stay comfortable.'),
    image: '/illustrations/seimbang.webp',
    rounds: 5,
    exit: 'any',
    durations: { INHALE: 5, HOLD_IN: 0, EXHALE: 5, HOLD_OUT: 0 },
  },
];

/** Mode uji: hanya tampil dengan ?debug=1 */
const NAPAS_PERUT: Technique = {
  id: 'perut',
  name: tx('Napas Perut', 'Belly Breathing'),
  pattern: '5-3-5',
  tagline: tx('Rasakan napas sampai ke perut', 'Feel the breath in your belly'),
  context: tx('Duduk santai', 'Sit comfortably'),
  accent: '#C8527A',
  hue: 0,
  bg: '#FCEEF3',
  tip: tx('Bernapas pelan, rasakan perut naik turun.', 'Breathe slowly and feel your belly rise and fall.'),
  rounds: 5,
  exit: 'nose',
  durations: { INHALE: 5, HOLD_IN: 3, EXHALE: 5, HOLD_OUT: 0 },
};

const MODE_UJI =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';

export const TECHNIQUES: Technique[] = MODE_UJI ? [...DASAR, NAPAS_PERUT] : DASAR;

export function exitLabel(exit: Exit): string {
  if (exit === 'mouth') return tx('mulut', 'mouth');
  if (exit === 'nose') return tx('hidung', 'nose');
  return tx('mulut atau hidung', 'mouth or nose');
}

export function techniqueById(id: string): Technique {
  return [...DASAR, NAPAS_PERUT].find((t) => t.id === id) ?? DASAR[0];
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
