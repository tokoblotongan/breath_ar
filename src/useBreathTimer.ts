import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Phase } from './breathSmoke';

const PHASE_SEC = 4;
export const TOTAL_PUTARAN = 5;
const ORDER: Exclude<Phase, 'IDLE'>[] = ['INHALE', 'HOLD_IN', 'EXHALE', 'HOLD_OUT'];

export interface BreathTimerRefData {
  running: boolean;
  phase: Phase;
  phaseSec: number; // lama total fase sekarang (detik)
  sisa: number; // sisa detik fase sekarang
  putaran: number; // 0..TOTAL_PUTARAN
}

export interface BreathTimerState extends BreathTimerRefData {
  totalPutaran: number;
}

const IDLE_DATA: BreathTimerRefData = {
  running: false,
  phase: 'IDLE',
  phaseSec: 0,
  sisa: 0,
  putaran: 0,
};

export function useBreathTimer(onFinish?: () => void): {
  state: BreathTimerState;
  timerRef: RefObject<BreathTimerRefData>;
  start: () => void;
  stop: () => void;
} {
  const [state, setState] = useState<BreathTimerState>({
    ...IDLE_DATA,
    totalPutaran: TOTAL_PUTARAN,
  });

  const timerRef = useRef<BreathTimerRefData>({ ...IDLE_DATA });
  const internalRef = useRef({
    orderIdx: 0,
    putaran: 1,
    phaseStart: 0,
  });
  const rafRef = useRef<number | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const syncStateIfNeeded = useCallback((next: BreathTimerRefData) => {
    setState((prev) => {
      if (
        prev.running === next.running &&
        prev.phase === next.phase &&
        prev.phaseSec === next.phaseSec &&
        prev.sisa === next.sisa &&
        prev.putaran === next.putaran
      ) {
        return prev;
      }
      return {
        ...next,
        totalPutaran: TOTAL_PUTARAN,
      };
    });
  }, []);

  const tick = useCallback(() => {
    if (!timerRef.current.running) return;

    const internal = internalRef.current;
    const now = performance.now();
    let elapsed = (now - internal.phaseStart) / 1000;

    while (elapsed >= PHASE_SEC) {
      internal.phaseStart += PHASE_SEC * 1000;
      elapsed -= PHASE_SEC;
      internal.orderIdx += 1;

      if (internal.orderIdx >= ORDER.length) {
        internal.orderIdx = 0;
        internal.putaran += 1;
        if (internal.putaran > TOTAL_PUTARAN) {
          timerRef.current = { ...IDLE_DATA };
          stopLoop();
          syncStateIfNeeded(timerRef.current);
          onFinishRef.current?.();
          return;
        }
      }
    }

    const phase = ORDER[internal.orderIdx];
    const sisa = Math.max(1, Math.ceil(PHASE_SEC - elapsed));
    const next: BreathTimerRefData = {
      running: true,
      phase,
      phaseSec: PHASE_SEC,
      sisa,
      putaran: internal.putaran,
    };
    timerRef.current = next;
    syncStateIfNeeded(next);

    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop, syncStateIfNeeded]);

  const start = useCallback(() => {
    stopLoop();
    internalRef.current = {
      orderIdx: 0,
      putaran: 1,
      phaseStart: performance.now(),
    };
    const next: BreathTimerRefData = {
      running: true,
      phase: 'INHALE',
      phaseSec: PHASE_SEC,
      sisa: PHASE_SEC,
      putaran: 1,
    };
    timerRef.current = next;
    setState({ ...next, totalPutaran: TOTAL_PUTARAN });
    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop, tick]);

  const stop = useCallback(() => {
    stopLoop();
    timerRef.current = { ...IDLE_DATA };
    setState({ ...IDLE_DATA, totalPutaran: TOTAL_PUTARAN });
  }, [stopLoop]);

  useEffect(() => {
    return () => {
      timerRef.current = { ...IDLE_DATA };
      stopLoop();
    };
  }, [stopLoop]);

  return { state, timerRef, start, stop };
}
