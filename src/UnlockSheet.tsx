import { useEffect, useRef, useState } from 'react';
import { tObj } from './locales';
import { PRICE_LABEL, startPurchase } from './pro';

interface Props {
  open: boolean;
  onClose: () => void;
}

const t = tObj<{
  title: string; priceNote: string; buy: string; later: string; notAvailable: string; items: string[];
}>('pro')!;

export default function UnlockSheet({ open, onClose }: Props) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const buyBtnRef = useRef<HTMLButtonElement | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setMsg(null);
      return;
    }
    const prevFocused = document.activeElement as HTMLElement | null;
    const t0 = window.setTimeout(() => {
      buyBtnRef.current?.focus();
    }, 0);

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

  const handleBuy = () => {
    const res = startPurchase();
    if (res === 'notAvailable') {
      setMsg(t.notAvailable);
    }
  };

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
        aria-labelledby="unlock-sheet-title"
        ref={sheetRef}
      >
        <h2 id="unlock-sheet-title" className="sheet-title">
          {t.title}
        </h2>

        <ul className="sheet-list">
          {t.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>

        <div className="sheet-price">
          <span className="sheet-price-value">{PRICE_LABEL}</span>
          <span className="sheet-price-note">{t.priceNote}</span>
        </div>

        {msg && (
          <div className="sheet-msg" role="status">
            {msg}
          </div>
        )}

        <div className="sheet-actions">
          <button
            type="button"
            ref={buyBtnRef}
            className="btn-primary sheet-buy"
            onClick={handleBuy}
          >
            {t.buy}
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}>
            {t.later}
          </button>
        </div>
      </div>
    </div>
  );
}
