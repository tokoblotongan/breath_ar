import { useEffect, useState } from 'react';
import { BreathBackOverlay, BreathFrontOverlay } from './BreathOverlay';
import PerutArt from './PerutArt';
import PhaseIcon from './PhaseIcon';
import { useSlideFx } from './pro';
import SlideSmokeCanvas from './SlideSmokeCanvas';
import type { Technique } from './techniques';

interface Props {
  technique: Technique;
  running?: boolean;
}

type ImgStage = 'primary' | 'fallback' | 'missing';

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

export default function BreathingArt({ technique, running = true }: Props) {
  const reduced = useReducedMotion();
  const [slideFx] = useSlideFx();
  const [imgStage, setImgStage] = useState<ImgStage>(() =>
    technique.image ? 'primary' : 'fallback'
  );

  // reset jika teknik atau gambar berubah
  useEffect(() => {
    setImgStage(technique.image ? 'primary' : 'fallback');
  }, [technique.id, technique.image]);

  const fallback = '/illustrations/napas.webp';
  const useHue = imgStage === 'fallback';
  const src =
    imgStage === 'primary' && technique.image ? technique.image : fallback;

  if (technique.id === 'perut') {
    return (
      <div className="breathing-art">
        <PerutArt running={!reduced && running} />
      </div>
    );
  }

  if (imgStage === 'missing') {
    return (
      <div className="breathing-art">
        <PhaseIcon
          phase="INHALE"
          exit={technique.exit}
          accent={technique.accent}
          animate={!reduced && running}
        />
      </div>
    );
  }

  if (useHue) {
    return (
      <div
        className="breathing-art"
        data-technique={technique.id}
        data-img-stage={imgStage}
        style={{ filter: `hue-rotate(${technique.hue}deg)` }}
      >
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="breathing-art-figure-static"
          onError={() => {
            setImgStage('missing');
          }}
        />
      </div>
    );
  }

  const useSmoke = slideFx === 'asap';

  return (
    <div
      className="breathing-art"
      data-technique={technique.id}
      data-img-stage={imgStage}
    >
      <BreathBackOverlay technique={technique} running={running} />
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="breathing-art-figure-static"
        onError={() => {
          setImgStage('fallback');
        }}
      />
      <BreathFrontOverlay
        technique={technique}
        running={running}
        airFlow={!useSmoke}
      />
      {useSmoke && (
        <SlideSmokeCanvas technique={technique} running={running} />
      )}
    </div>
  );
}
