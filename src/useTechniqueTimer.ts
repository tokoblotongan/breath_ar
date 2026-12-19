import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';
import type { Exit, Phase } from './breathSmoke';
import type { Technique } from './techniques';
import type { BreathTimerRefData } from './useBreathTimer';

export type BreathPhase = Phase;

export interface TechTimerState {
  running: boolean;
  phase: BreathPhase;
  phaseSec: number; // lama total fase sekarang (detik)
  remaining: number; // sisa detik fase sekarang
  round: number; // 1..totalRounds (0 saat IDLE)
  totalRounds: number;
}

interface PhaseStep {
  phase: Exclude<BreathPhase, 'IDLE'>;
  dur: number;
}

function buildSteps(tech: Technique): PhaseStep[] {
  const d = tech.durations;
  const steps: PhaseStep[] = [];
  if (d.INHALE > 0) steps.push({ phase: 'INHALE', dur: d.INHALE });
  if (d.HOLD_IN > 0) steps.push({ phase: 'HOLD_IN', dur: d.HOLD_IN });
  if (d.EXHALE > 0) steps.push({ phase: 'EXHALE', dur: d.EXHALE });
  if (d.HOLD_OUT > 0) steps.push({ phase: 'HOLD_OUT', dur: d.HOLD_OUT });
  if (steps.length === 0) steps.push({ phase: 'INHALE', dur: 4 });
  return steps;
}

export function useTechniqueTimer(onFinish?: () => void): {
  state: TechTimerState;
  timerRef: RefObject<BreathTimerRefData>;
  start: (tech: Technique) => void;
  stop: () => void;
} {
  const [state, setState] = useState<TechTimerState>({
    running: false,
    phase: 'IDLE',
    phaseSec: 0,
    remaining: 0,
    round: 0,
    totalRounds: 5,
  });

  const timerRef = useRef<BreathTimerRefData>({
    running: false,
    phase: 'IDLE',
    phaseSec: 0,
    sisa: 0,
    putaran: 0,
    exit: 'any',
  });

  const internalRef = useRef({
    running: false,
    steps: [] as PhaseStep[],
    stepIdx: 0,
    round: 1,
    totalRounds: 5,
    exit: 'any' as Exit,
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

  const tick = useCallback(() => {
    const s = internalRef.current;
    if (!s.running) return;

    const now = performance.now();
    let elapsed = (now - s.phaseStart) / 1000;
    let cur = s.steps[s.stepIdx];

    while (elapsed >= cur.dur) {
      s.phaseStart += cur.dur * 1000;
      elapsed -= cur.dur;
      s.stepIdx += 1;
      if (s.stepIdx >= s.steps.length) {
        s.stepIdx = 0;
        s.round += 1;
        if (s.round > s.totalRounds) {
          s.running = false;
          stopLoop();
          timerRef.current = {
            running: false,
            phase: 'IDLE',
            phaseSec: 0,
            sisa: 0,
            putaran: s.totalRounds,
            exit: s.exit,
          };
          setState({
            running: false,
            phase: 'IDLE',
            phaseSec: 0,
            remaining: 0,
            round: s.totalRounds,
            totalRounds: s.totalRounds,
          });
          onFinishRef.current?.();
          return;
        }
      }
      cur = s.steps[s.stepIdx];
    }

    const remaining = Math.max(0, cur.dur - elapsed);
    const round = Math.min(s.round, s.totalRounds);

    // phaseSec = LAMA TOTAL fase sekarang (dibutuhkan BreathSmoke & CloudCrown)
    timerRef.current = {
      running: true,
      phase: cur.phase,
      phaseSec: cur.dur,
      sisa: remaining,
      putaran: round,
      exit: s.exit,
    };

    setState({
      running: true,
      phase: cur.phase,
      phaseSec: cur.dur,
      remaining,
      round,
      totalRounds: s.totalRounds,
    });

    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop]);

  const start = useCallback(
    (tech: Technique) => {
      const s = internalRef.current;
      const steps = buildSteps(tech);
      const first = steps[0];

      s.running = true;
      s.steps = steps;
      s.stepIdx = 0;
      s.round = 1;
      s.totalRounds = tech.rounds;
      s.exit = tech.exit;
      s.phaseStart = performance.now();

      timerRef.current = {
        running: true,
        phase: first.phase,
        phaseSec: first.dur,
        sisa: first.dur,
        putaran: 1,
        exit: tech.exit,
      };

      setState({
        running: true,
        phase: first.phase,
        phaseSec: first.dur,
        remaining: first.dur,
        round: 1,
        totalRounds: tech.rounds,
      });

      stopLoop();
      rafRef.current = requestAnimationFrame(tick);
    },
    [stopLoop, tick]
  );

  const stop = useCallback(() => {
    const s = internalRef.current;
    s.running = false;
    s.stepIdx = 0;
    s.round = 0;
    stopLoop();

    timerRef.current = {
      running: false,
      phase: 'IDLE',
      phaseSec: 0,
      sisa: 0,
      putaran: 0,
      exit: s.exit,
    };

    setState({
      running: false,
      phase: 'IDLE',
      phaseSec: 0,
      remaining: 0,
      round: 0,
      totalRounds: s.totalRounds,
    });
  }, [stopLoop]);

  useEffect(() => {
    return () => {
      internalRef.current.running = false;
      timerRef.current = {
        running: false,
        phase: 'IDLE',
        phaseSec: 0,
        sisa: 0,
        putaran: 0,
        exit: internalRef.current.exit,
      };
      stopLoop();
    };
  }, [stopLoop]);

  return { state, timerRef, start, stop };
}
