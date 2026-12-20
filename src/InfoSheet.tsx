import { useEffect, useRef } from 'react';
import { t, tList, tObj } from './locales';
import { patternFromDurations, type Technique } from './techniques';

interface InfoData {
  intro: string;
  steps: string[];
  benefits: { title: string; text: string }[];
  safety: string[];
}

interface Props {
  open: boolean;
  technique: Technique | null;
  onClose: () => void;
}

export default function InfoSheet({ open, technique, onClose }: Props) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const t0 = window.setTimeout(() => closeBtnRef.current?.focus(), 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab') {
        const root = sheetRef.current;
        if (!root) return;
        const focusables = root.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t0);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open || !technique) return null;

  const id = technique.id;
  const data = tObj<InfoData>(`technique.${id}.info`);
  const intro = data?.intro ?? '';
  const steps = data?.steps ?? [];
  const benefits = data?.benefits ?? [];
  const safety = data?.safety ?? [];
  const safetyCommon = tList('info.safetyCommon');
  const features = tList('info.featureList');

  const accent = technique.accent;
  const bg = technique.bg;

  const titleText = `${technique.name} (${patternFromDurations(technique)})`;

  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="sheet info-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-sheet-title"
        ref={sheetRef}
        style={{ ['--accent' as string]: accent, ['--bg' as string]: bg }}
      >
        <div className="info-sheet-header">
          <h2 id="info-sheet-title" className="sheet-title">
            {t('info.title')}
          </h2>
          <div className="info-sheet-tech">{titleText}</div>
        </div>

        <div className="info-sheet-body">
          {intro && <p className="info-intro">{intro}</p>}

          {steps.length > 0 && (
            <section className="info-section">
              <h3 className="info-h">{t('info.how')}</h3>
              <ol className="info-steps">
                {steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </section>
          )}

          {benefits.length > 0 && (
            <section className="info-section">
              <h3 className="info-h">{t('info.benefits')}</h3>
              <ul className="info-benefits">
                {benefits.map((b, i) => (
                  <li key={i}>
                    <div className="info-benefit-title">{b.title}</div>
                    <div className="info-benefit-text">{b.text}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="info-section">
            <h3 className="info-h">{t('info.safety')}</h3>
            <div className="info-safety-box">
              <ul className="info-safety-list">
                {safetyCommon.map((s, i) => (
                  <li key={`c-${i}`}>{s}</li>
                ))}
                {safety.map((s, i) => (
                  <li key={`s-${i}`}>{s}</li>
                ))}
              </ul>
            </div>
          </section>

          {features.length > 0 && (
            <section className="info-section">
              <h3 className="info-h">{t('info.features')}</h3>
              <ul className="info-features">
                {features.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="info-sheet-footer">
          <button
            type="button"
            ref={closeBtnRef}
            className="btn-primary info-close-btn"
            style={{ background: accent }}
            onClick={onClose}
          >
            {t('info.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
