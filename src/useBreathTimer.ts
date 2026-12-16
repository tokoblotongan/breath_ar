import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Exit, Phase } from './breathSmoke';
import type { Technique } from './techniques';

const PHASE_ORDER: Exclude<Phase, 'IDLE'>[] = [
  'INHALE',
  'HOLD_IN',
  'EXHALE',
  'HOLD_OUT',
];

interface ActiveStep {
  phase: Exclude<Phase, 'IDLE'>;
  sec: number;
}

function buildSteps(technique: Technique): ActiveStep[] {
  return PHASE_ORDER.map((phase) => ({
    phase,
    sec: technique.durations[phase],
  })).filter((step) => step.sec > 0);
}

export interface BreathTimerRefData {
  running: boolean;
  phase: Phase;
  phaseSec: number; // lama total fase sekarang (detik)
  sisa: number; // sisa detik fase sekarang
  putaran: number; // 0..totalPutaran
  exit: Exit;
}

export interface BreathTimerState extends BreathTimerRefData {
  totalPutaran: number;
}

export function useBreathTimer(
  technique: Technique,
  onFinish?: () => void
): {
  state: BreathTimerState;
  timerRef: RefObject<BreathTimerRefData>;
  start: () => void;
  stop: () => void;
} {
  const [state, setState] = useState<BreathTimerState>({
    running: false,
    phase: 'IDLE',
    phaseSec: 0,
    sisa: 0,
    putaran: 0,
    exit: technique.exit,
    totalPutaran: technique.rounds,
  });

  const techniqueRef = useRef(technique);
  techniqueRef.current = technique;

  const timerRef = useRef<BreathTimerRefData>({
    running: false,
    phase: 'IDLE',
    phaseSec: 0,
    sisa: 0,
    putaran: 0,
    exit: technique.exit,
  });

  const internalRef = useRef<{
    steps: ActiveStep[];
    rounds: number;
    exit: Exit;
    orderIdx: number;
    putaran: number;
    phaseStart: number;
  }>({
    steps: buildSteps(technique),
    rounds: technique.rounds,
    exit: technique.exit,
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

  const syncStateIfNeeded = useCallback(
    (next: BreathTimerRefData, totalPutaran: number) => {
      setState((prev) => {
        if (
          prev.running === next.running &&
          prev.phase === next.phase &&
          prev.phaseSec === next.phaseSec &&
          prev.sisa === next.sisa &&
          prev.putaran === next.putaran &&
          prev.exit === next.exit &&
          prev.totalPutaran === totalPutaran
        ) {
          return prev;
        }
        return {
          ...next,
          totalPutaran,
        };
      });
    },
    []
  );

  // Perbarui totalPutaran dan exit saat teknik diganti dalam keadaan IDLE
  useEffect(() => {
    if (timerRef.current.running) return;
    const idle: BreathTimerRefData = {
      running: false,
      phase: 'IDLE',
      phaseSec: 0,
      sisa: 0,
      putaran: 0,
      exit: technique.exit,
    };
    timerRef.current = idle;
    syncStateIfNeeded(idle, technique.rounds);
  }, [technique, syncStateIfNeeded]);

  const tick = useCallback(() => {
    if (!timerRef.current.running) return;

    const internal = internalRef.current;
    const now = performance.now();
    let elapsed = (now - internal.phaseStart) / 1000;
    let current = internal.steps[internal.orderIdx];

    while (elapsed >= current.sec) {
      internal.phaseStart += current.sec * 1000;
      elapsed -= current.sec;
      internal.orderIdx += 1;

      if (internal.orderIdx >= internal.steps.length) {
        internal.orderIdx = 0;
        internal.putaran += 1;
        if (internal.putaran > internal.rounds) {
          const doneData: BreathTimerRefData = {
            running: false,
            phase: 'IDLE',
            phaseSec: 0,
            sisa: 0,
            putaran: 0,
            exit: techniqueRef.current.exit,
          };
          timerRef.current = doneData;
          stopLoop();
          syncStateIfNeeded(doneData, techniqueRef.current.rounds);
          onFinishRef.current?.();
          return;
        }
      }
      current = internal.steps[internal.orderIdx];
    }

    const sisa = Math.max(1, Math.ceil(current.sec - elapsed));
    const next: BreathTimerRefData = {
      running: true,
      phase: current.phase,
      phaseSec: current.sec,
      sisa,
      putaran: internal.putaran,
      exit: internal.exit,
    };
    timerRef.current = next;
    syncStateIfNeeded(next, internal.rounds);

    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop, syncStateIfNeeded]);

  const start = useCallback(() => {
    stopLoop();
    const t = techniqueRef.current;
    const steps = buildSteps(t);
    if (steps.length === 0) return;

    internalRef.current = {
      steps,
      rounds: t.rounds,
      exit: t.exit,
      orderIdx: 0,
      putaran: 1,
      phaseStart: performance.now(),
    };
    const first = steps[0];
    const next: BreathTimerRefData = {
      running: true,
      phase: first.phase,
      phaseSec: first.sec,
      sisa: first.sec,
      putaran: 1,
      exit: t.exit,
    };
    timerRef.current = next;
    setState({ ...next, totalPutaran: t.rounds });
    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop, tick]);

  const stop = useCallback(() => {
    stopLoop();
    const t = techniqueRef.current;
    const idle: BreathTimerRefData = {
      running: false,
      phase: 'IDLE',
      phaseSec: 0,
      sisa: 0,
      putaran: 0,
      exit: t.exit,
    };
    timerRef.current = idle;
    setState({ ...idle, totalPutaran: t.rounds });
  }, [stopLoop]);

  useEffect(() => {
    return () => {
      timerRef.current = {
        running: false,
        phase: 'IDLE',
        phaseSec: 0,
        sisa: 0,
        putaran: 0,
        exit: techniqueRef.current.exit,
      };
      stopLoop();
    };
  }, [stopLoop]);

  return { state, timerRef, start, stop };
}
