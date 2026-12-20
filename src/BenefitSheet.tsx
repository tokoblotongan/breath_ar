import { useEffect, useRef } from 'react';
import id from './locales/id.json';

interface Props {
  open: boolean;
  techniqueName: string;
  onClose: () => void;
}

const t = id.benefit;

export default function BenefitSheet({ open, techniqueName, onClose }: Props) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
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
      prevFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="benefit-sheet-title"
        ref={sheetRef}
      >
        <h2 id="benefit-sheet-title" className="sheet-title">
          {t.title}
        </h2>
        <div className="sheet-sub">{techniqueName}</div>
        <ul className="sheet-list">
          {t.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
        <div className="sheet-actions">
          <button
            type="button"
            ref={closeBtnRef}
            className="btn-primary sheet-buy"
            onClick={onClose}
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
