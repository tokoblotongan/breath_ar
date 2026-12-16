import type { Exit } from './breathSmoke';

export interface Technique {
  id: string;
  name: string;
  durations: {
    INHALE: number;
    HOLD_IN: number;
    EXHALE: number;
    HOLD_OUT: number;
  };
  rounds: number;
  exit: Exit;
}

export const TECHNIQUES: Technique[] = [
  {
    id: 'santai',
    name: 'Santai (Diafragma)',
    durations: { INHALE: 4, HOLD_IN: 2, EXHALE: 6, HOLD_OUT: 0 },
    rounds: 6,
    exit: 'any',
  },
  {
    id: 'kotak',
    name: 'Kotak',
    durations: { INHALE: 4, HOLD_IN: 4, EXHALE: 4, HOLD_OUT: 4 },
    rounds: 5,
    exit: 'nose',
  },
  {
    id: '4-7-8',
    name: '4-7-8',
    durations: { INHALE: 4, HOLD_IN: 7, EXHALE: 8, HOLD_OUT: 0 },
    rounds: 4,
    exit: 'mouth',
  },
  {
    id: 'bibir-mengerucut',
    name: 'Bibir Mengerucut',
    durations: { INHALE: 2, HOLD_IN: 0, EXHALE: 4, HOLD_OUT: 0 },
    rounds: 8,
    exit: 'mouth',
  },
  {
    id: 'seimbang',
    name: 'Seimbang',
    durations: { INHALE: 5, HOLD_IN: 0, EXHALE: 5, HOLD_OUT: 0 },
    rounds: 6,
    exit: 'nose',
  },
];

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
