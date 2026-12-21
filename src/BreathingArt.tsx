import { useEffect, useState } from 'react';
import PhaseIcon from './PhaseIcon';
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

const AIRFLOW_DURATION: Record<string, string> = {
  santai: '4.2s',
  kotak: '4s',
  '4-7-8': '4.5s',
  'bibir-mengerucut': '3.5s',
  seimbang: '4s',
};

export default function BreathingArt({ technique, running = true }: Props) {
  const reduced = useReducedMotion();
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
  const airflowDuration = AIRFLOW_DURATION[technique.id] ?? '4s';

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
          className="breathing-art-layer"
          onError={() => {
            setImgStage('missing');
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="breathing-art"
      data-technique={technique.id}
      data-img-stage={imgStage}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="breathing-art-layer breathing-art-airflow"
        style={{
          animationDuration: airflowDuration,
          animationPlayState: !reduced && running ? 'running' : 'paused',
        }}
        onError={() => {
          setImgStage('fallback');
        }}
      />
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="breathing-art-layer breathing-art-figure"
        onError={() => {
          setImgStage('fallback');
        }}
      />
    </div>
  );
}
