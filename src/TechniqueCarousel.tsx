import { useCallback, useEffect, useRef, useState } from 'react';
import BreathingArt from './BreathingArt';
import id from './locales/id.json';
import { canUse, usePro } from './pro';
import { exitLabel, patternFromDurations, TECHNIQUES } from './techniques';

interface Props {
  activeId: string;
  onActiveChange: (id: string, index: number) => void;
  onStart: (techniqueId: string) => void;
  onLockedStart: (techniqueId: string) => void;
  onBenefit: (techniqueId: string) => void;
}

function phaseSummary(tech: (typeof TECHNIQUES)[number]): string {
  const d = tech.durations;
  const parts: string[] = [];
  if (d.INHALE > 0) parts.push(`Tarik ${d.INHALE} dtk`);
  if (d.HOLD_IN > 0) parts.push(`Tahan ${d.HOLD_IN} dtk`);
  if (d.EXHALE > 0) parts.push(`Hembus ${d.EXHALE} dtk`);
  if (d.HOLD_OUT > 0) parts.push(`Tahan ${d.HOLD_OUT} dtk`);
  return parts.join(' → ') + ` (${exitLabel(tech.exit)})`;
}

function LockIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default function TechniqueCarousel({
  activeId,
  onActiveChange,
  onStart,
  onLockedStart,
  onBenefit,
}: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState<number>(() => {
    const i = TECHNIQUES.findIndex((t) => t.id === activeId);
    return i >= 0 ? i : 0;
  });
  const indexRef = useRef(index);
  indexRef.current = index;
  const rafRef = useRef<number | null>(null);
  // ikut berubah saat status Pro berubah
  const pro = usePro();

  // sinkronkan initial scroll ke slide aktif
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const w = el.clientWidth;
    el.scrollTo({ left: w * indexRef.current, behavior: 'auto' });
  }, []);

  const computeNearest = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const w = el.clientWidth || 1;
    const i = Math.round(el.scrollLeft / w);
    const clamped = Math.max(0, Math.min(TECHNIQUES.length - 1, i));
    if (indexRef.current !== clamped) {
      indexRef.current = clamped;
      setIndex(clamped);
      onActiveChange(TECHNIQUES[clamped].id, clamped);
    }
  }, [onActiveChange]);

  const onScroll = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      computeNearest();
    });
  }, [computeNearest]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const goTo = useCallback(
    (i: number) => {
      const el = trackRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(TECHNIQUES.length - 1, i));
      el.scrollTo({ left: el.clientWidth * clamped, behavior: 'smooth' });
      indexRef.current = clamped;
      setIndex(clamped);
      onActiveChange(TECHNIQUES[clamped].id, clamped);
    },
    [onActiveChange]
  );

  const active = TECHNIQUES[index];

  return (
    <div className="carousel-root">
      <div className="carousel-track" ref={trackRef} onScroll={onScroll}>
        {TECHNIQUES.map((t, i) => {
          const isActive = i === index;
          const locked = !pro && !canUse(t.id);
          return (
            <section
              key={t.id}
              className="carousel-slide"
              aria-hidden={!isActive}
            >
              <div className="slide-topbar">
                <button
                  type="button"
                  className="benefit-btn"
                  onClick={() => onBenefit(t.id)}
                >
                  {id.benefit.button}
                </button>
              </div>

              <div className="slide-head">
                <h2 className="slide-title">{t.name}</h2>
                <div className="slide-pattern">{patternFromDurations(t)}</div>
                <div className="slide-tagline">{t.tagline}</div>
              </div>

              <div className="slide-art">
                <BreathingArt technique={t} running={isActive} />
              </div>

              <div className="slide-flow">{phaseSummary(t)}</div>
              <div className="slide-tip">{t.tip}</div>

              {locked ? (
                <button
                  type="button"
                  className="slide-start-btn slide-lock-btn"
                  style={{ background: t.accent }}
                  onClick={() => onLockedStart(t.id)}
                >
                  <LockIcon />
                  <span>{id.pro.unlockButton}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="slide-start-btn"
                  style={{ background: t.accent }}
                  onClick={() => onStart(t.id)}
                >
                  Mulai
                </button>
              )}
            </section>
          );
        })}
      </div>

      <div className="carousel-dots" role="tablist" aria-label="Pilih teknik">
        {TECHNIQUES.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Slide ${i + 1}: ${t.name}`}
            className={
              'carousel-dot' + (i === index ? ' carousel-dot-active' : '')
            }
            style={i === index ? { background: active.accent } : undefined}
            onClick={() => goTo(i)}
          />
        ))}
      </div>

      <div className="carousel-warning">Berhenti jika pusing.</div>
    </div>
  );
}
