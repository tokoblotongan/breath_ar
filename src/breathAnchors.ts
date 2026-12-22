export interface AnchorPoint {
  x: number;
  y: number;
}

export interface TechniqueAnchor {
  nose: AnchorPoint;
  /** Titik keluar udara di lubang hidung (dipakai bila outPort === 'nose'). */
  nostril: AnchorPoint;
  mouth: AnchorPoint;
  /** Titik keluar hembusan sesuai desain tiap teknik. */
  outPort: 'nose' | 'mouth';
}

/**
 * Titik jangkar hidung & mulut dalam koordinat viewBox="0 0 1024 1024"
 * untuk tiap ilustrasi di /illustrations/<id>.webp.
 */
export const ANCHORS: Record<string, TechniqueAnchor> = {
  santai: {
    nose: { x: 552, y: 472 },
    nostril: { x: 526, y: 500 },
    mouth: { x: 526, y: 545 },
    outPort: 'mouth',
  },
  kotak: {
    nose: { x: 548, y: 472 },
    nostril: { x: 522, y: 500 },
    mouth: { x: 522, y: 545 },
    outPort: 'nose',
  },
  '4-7-8': {
    nose: { x: 546, y: 472 },
    nostril: { x: 520, y: 500 },
    mouth: { x: 522, y: 545 },
    outPort: 'mouth',
  },
  'bibir-mengerucut': {
    nose: { x: 579, y: 482 },
    nostril: { x: 553, y: 510 },
    mouth: { x: 560, y: 545 },
    outPort: 'mouth',
  },
  seimbang: {
    nose: { x: 554, y: 492 },
    nostril: { x: 530, y: 510 },
    mouth: { x: 529, y: 548 },
    outPort: 'nose',
  },
};

export function anchorFor(id: string): TechniqueAnchor {
  return ANCHORS[id] ?? ANCHORS.santai;
}
