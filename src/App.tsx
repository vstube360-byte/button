/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { TactileButton } from './components/TactileButton';
import {
  formatSeconds,
  FreePlayReadout,
  GameMode,
  ModeSelector,
  PrecisionAttempt,
  PrecisionReadout,
  SprintPhase,
  SprintReadout,
} from './components/ModePanels';
import {
  playFinishChime,
  playPressSound,
  playReleaseSound,
  playSuccessPing,
} from './lib/audio';
import { loadStats, SavedStats, saveStats } from './lib/storage';

const SPRINT_DURATION_MS = 10_000;
const PRECISION_TARGETS_MS = [500, 750, 1000, 1250, 1500, 2000, 2500];

function pickNextTarget(currentMs: number): number {
  const pool = PRECISION_TARGETS_MS.filter((t) => t !== currentMs);
  return pool[Math.floor(Math.random() * pool.length)];
}

function ratePrecisionDelta(absDeltaMs: number): PrecisionAttempt['rating'] {
  if (absDeltaMs <= 45) return 'Perfect';
  if (absDeltaMs <= 120) return 'Close';
  if (absDeltaMs <= 260) return 'Good';
  return 'Off';
}

export default function App() {
  const [stats, setStats] = useState<SavedStats>(() => loadStats());
  const [mode, setMode] = useState<GameMode>('free');
  const [isPressed, setIsPressed] = useState(false);
  const [rippleKey, setRippleKey] = useState(0);

  // Free Play state
  const [sessionPresses, setSessionPresses] = useState(0);
  const [liveHoldMs, setLiveHoldMs] = useState(0);
  const [lastHoldMs, setLastHoldMs] = useState<number | null>(null);

  // Sprint 10s state
  const [sprintPhase, setSprintPhase] = useState<SprintPhase>('READY');
  const [sprintPresses, setSprintPresses] = useState(0);
  const [sprintRemainingMs, setSprintRemainingMs] = useState(SPRINT_DURATION_MS);

  // Precision Hold state
  const [targetMs, setTargetMs] = useState(1000);
  const [lastAttempt, setLastAttempt] = useState<PrecisionAttempt | null>(null);
  const [precisionStreak, setPrecisionStreak] = useState(0);

  // Refs for jitter-free press/release guards and timers
  const isPressedRef = useRef(false);
  const pressStartTimeRef = useRef<number | null>(null);
  const modeRef = useRef<GameMode>(mode);
  const sprintPhaseRef = useRef<SprintPhase>(sprintPhase);
  const sprintStartTimeRef = useRef<number | null>(null);
  const sprintPressesRef = useRef(0);
  const mutedRef = useRef(stats.muted);
  const targetMsRef = useRef(targetMs);
  const precisionStreakRef = useRef(precisionStreak);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    sprintPhaseRef.current = sprintPhase;
  }, [sprintPhase]);

  useEffect(() => {
    mutedRef.current = stats.muted;
  }, [stats.muted]);

  useEffect(() => {
    targetMsRef.current = targetMs;
  }, [targetMs]);

  useEffect(() => {
    precisionStreakRef.current = precisionStreak;
  }, [precisionStreak]);

  const updateStats = useCallback((updater: (prev: SavedStats) => SavedStats) => {
    setStats((prev) => {
      const next = updater(prev);
      saveStats(next);
      return next;
    });
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const finishSprint = useCallback(() => {
    stopRaf();
    sprintPhaseRef.current = 'FINISHED';
    setSprintPhase('FINISHED');
    setSprintRemainingMs(0);

    // Ensure button returns to normal when clock runs out
    if (isPressedRef.current) {
      isPressedRef.current = false;
      pressStartTimeRef.current = null;
      setIsPressed(false);
      setLiveHoldMs(0);
    }

    const finalCount = sprintPressesRef.current;
    playFinishChime(mutedRef.current);
    updateStats((prev) => ({
      ...prev,
      bestSprintCount: Math.max(prev.bestSprintCount, finalCount),
    }));
  }, [stopRaf, updateStats]);

  // Animation loop driving live hold duration and sprint countdown
  const startAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) return;

    const tick = () => {
      const now = performance.now();
      let keepRunning = false;

      if (isPressedRef.current && pressStartTimeRef.current !== null) {
        if (modeRef.current === 'free') {
          setLiveHoldMs(now - pressStartTimeRef.current);
          keepRunning = true;
        }
      }

      if (
        modeRef.current === 'sprint' &&
        sprintPhaseRef.current === 'PLAYING' &&
        sprintStartTimeRef.current !== null
      ) {
        const remaining = SPRINT_DURATION_MS - (now - sprintStartTimeRef.current);
        if (remaining <= 0) {
          finishSprint();
          return;
        }
        setSprintRemainingMs(remaining);
        keepRunning = true;
      }

      if (keepRunning) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [finishSprint]);

  useEffect(() => {
    return () => stopRaf();
  }, [stopRaf]);

  const handlePressStart = useCallback(() => {
    if (isPressedRef.current) return;
    if (modeRef.current === 'sprint' && sprintPhaseRef.current === 'FINISHED') return;

    const now = performance.now();
    isPressedRef.current = true;
    pressStartTimeRef.current = now;
    setIsPressed(true);
    setLiveHoldMs(0);
    setRippleKey((k) => k + 1);
    playPressSound(mutedRef.current);

    updateStats((prev) => ({
      ...prev,
      totalPresses: prev.totalPresses + 1,
    }));

    if (modeRef.current === 'free') {
      setSessionPresses((c) => c + 1);
      startAnimationLoop();
      return;
    }

    if (modeRef.current === 'sprint') {
      if (sprintPhaseRef.current === 'READY') {
        sprintPhaseRef.current = 'PLAYING';
        sprintStartTimeRef.current = now;
        sprintPressesRef.current = 1;
        setSprintPhase('PLAYING');
        setSprintPresses(1);
        setSprintRemainingMs(SPRINT_DURATION_MS);
        startAnimationLoop();
      } else if (sprintPhaseRef.current === 'PLAYING') {
        sprintPressesRef.current += 1;
        setSprintPresses(sprintPressesRef.current);
        startAnimationLoop();
      }
    }
  }, [startAnimationLoop, updateStats]);

  const handlePressEnd = useCallback(() => {
    if (!isPressedRef.current) return;

    const now = performance.now();
    const start = pressStartTimeRef.current;
    const heldMs = start !== null ? Math.max(0, now - start) : 0;

    isPressedRef.current = false;
    pressStartTimeRef.current = null;
    setIsPressed(false);
    setLiveHoldMs(0);
    playReleaseSound(mutedRef.current);

    if (modeRef.current === 'free') {
      setLastHoldMs(heldMs);
      updateStats((prev) => ({
        ...prev,
        longestHoldMs: Math.max(prev.longestHoldMs, heldMs),
      }));
      stopRaf();
      return;
    }

    if (modeRef.current === 'precision') {
      const target = targetMsRef.current;
      const absDelta = Math.abs(heldMs - target);
      const rating = ratePrecisionDelta(absDelta);
      const nextStreak = rating === 'Perfect' || rating === 'Close' ? precisionStreakRef.current + 1 : 0;

      precisionStreakRef.current = nextStreak;
      setPrecisionStreak(nextStreak);
      setLastAttempt({
        targetMs: target,
        actualMs: heldMs,
        deltaMs: absDelta,
        rating,
      });

      if (rating === 'Perfect' || rating === 'Close') {
        playSuccessPing(mutedRef.current);
      }

      updateStats((prev) => ({
        ...prev,
        longestHoldMs: Math.max(prev.longestHoldMs, heldMs),
        bestPrecisionDeltaMs:
          prev.bestPrecisionDeltaMs === null
            ? absDelta
            : Math.min(prev.bestPrecisionDeltaMs, absDelta),
        bestPrecisionStreak: Math.max(prev.bestPrecisionStreak, nextStreak),
      }));

      setTargetMs((prevTarget) => pickNextTarget(prevTarget));
    }
  }, [stopRaf, updateStats]);

  // Keyboard support: Space or Enter holds button green and releases back to normal
  useEffect(() => {
    const isInteractiveControl = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select';
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if (isInteractiveControl(e.target)) return;
      // Avoid hijacking Enter/Space when focused on tab/utility buttons
      if (e.target instanceof HTMLElement && e.target.closest('button') && !e.target.classList.contains('switch-focus')) {
        return;
      }
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      handlePressStart();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if (isPressedRef.current) {
        e.preventDefault();
        handlePressEnd();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handlePressEnd, handlePressStart]);

  const handleRestartSprint = useCallback(() => {
    stopRaf();
    isPressedRef.current = false;
    pressStartTimeRef.current = null;
    sprintStartTimeRef.current = null;
    sprintPressesRef.current = 0;
    sprintPhaseRef.current = 'READY';
    setIsPressed(false);
    setLiveHoldMs(0);
    setSprintPhase('READY');
    setSprintPresses(0);
    setSprintRemainingMs(SPRINT_DURATION_MS);
  }, [stopRaf]);

  const handleChangeMode = useCallback(
    (nextMode: GameMode) => {
      stopRaf();
      isPressedRef.current = false;
      pressStartTimeRef.current = null;
      setIsPressed(false);
      setLiveHoldMs(0);
      setMode(nextMode);
      modeRef.current = nextMode;

      if (nextMode === 'sprint') {
        handleRestartSprint();
      }
    },
    [handleRestartSprint, stopRaf],
  );

  const handleResetSession = useCallback(() => {
    setSessionPresses(0);
    setLastHoldMs(null);
    setLiveHoldMs(0);
  }, []);

  const handleNextTarget = useCallback(() => {
    setTargetMs((curr) => pickNextTarget(curr));
  }, []);

  const handleToggleMute = useCallback(() => {
    updateStats((prev) => ({
      ...prev,
      muted: !prev.muted,
    }));
  }, [updateStats]);

  // Determine button copy so state is clearly conveyed in both color and text
  const idleLabel =
    mode === 'sprint' && sprintPhase === 'FINISHED' ? 'Done' : 'Press';
  const pressedLabel = 'Green';

  let subLabel: string | undefined;
  if (mode === 'free') {
    subLabel = isPressed ? formatSeconds(liveHoldMs) : 'Normal';
  } else if (mode === 'sprint') {
    subLabel = isPressed
      ? `${sprintPresses}`
      : sprintPhase === 'FINISHED'
        ? `${sprintPresses} presses`
        : 'Normal';
  } else {
    subLabel = isPressed ? 'Release on time' : formatSeconds(targetMs);
  }

  const sprintProgressRatio =
    mode === 'sprint' ? sprintRemainingMs / SPRINT_DURATION_MS : null;

  return (
    <div className="studio-backdrop flex min-h-dvh flex-col">
      {/* Clean single-row top bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-8 px-6 py-5 sm:px-8">
        <a
          href="/"
          className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.02em] text-[#171a16] whitespace-nowrap shrink-0"
        >
          Green Press
        </a>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={stats.muted ? 'Unmute switch sounds' : 'Mute switch sounds'}
          aria-pressed={!stats.muted}
          className="focus-ring inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-[#555c54] transition-colors hover:bg-[#e3e5df] hover:text-[#171a16]"
        >
          {stats.muted ? (
            <>
              <VolumeX className="h-4 w-4" aria-hidden="true" />
              <span>Sound off</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>Sound on</span>
            </>
          )}
        </button>
      </header>

      {/* Main centered interactive switch stage */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 pb-12 pt-2 sm:px-8">
        <div className="mb-8 flex flex-col items-center text-center sm:mb-10">
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(2rem,4vw,2.75rem)] font-semibold tracking-[-0.025em] text-[#171a16] text-balance">
            Press for green. Release for normal.
          </h1>

          <div className="mt-5">
            <ModeSelector mode={mode} onChangeMode={handleChangeMode} />
          </div>
        </div>

        {/* Dominant tactile button anchor */}
        <div className="my-2 sm:my-4">
          <TactileButton
            isPressed={isPressed}
            disabled={mode === 'sprint' && sprintPhase === 'FINISHED'}
            rippleKey={rippleKey}
            idleLabel={idleLabel}
            pressedLabel={pressedLabel}
            subLabel={subLabel}
            progressRatio={sprintProgressRatio}
            onPressStart={handlePressStart}
            onPressEnd={handlePressEnd}
          />
        </div>

        {/* Mode-specific unboxed readout metrics & controls */}
        <div className="mt-10 flex w-full flex-col items-center sm:mt-12">
          {mode === 'free' && (
            <FreePlayReadout
              sessionPresses={sessionPresses}
              totalPresses={stats.totalPresses}
              lastHoldMs={lastHoldMs}
              longestHoldMs={stats.longestHoldMs}
              onResetSession={handleResetSession}
            />
          )}

          {mode === 'sprint' && (
            <SprintReadout
              phase={sprintPhase}
              presses={sprintPresses}
              remainingMs={sprintRemainingMs}
              bestSprintCount={stats.bestSprintCount}
              durationMs={SPRINT_DURATION_MS}
              onRestart={handleRestartSprint}
            />
          )}

          {mode === 'precision' && (
            <PrecisionReadout
              targetMs={targetMs}
              lastAttempt={lastAttempt}
              streak={precisionStreak}
              bestDeltaMs={stats.bestPrecisionDeltaMs}
              bestStreak={stats.bestPrecisionStreak}
              onNextTarget={handleNextTarget}
            />
          )}
        </div>
      </main>

      {/* Quiet bottom helper line */}
      <footer className="mx-auto w-full max-w-5xl px-6 pb-6 text-center text-xs text-[#555c54]">
        <span>Mouse, touch, or Spacebar</span>
        <span aria-hidden="true" className="mx-2 text-[#8d948a]">·</span>
        <span>State: {isPressed ? 'Green (Pressed)' : 'Normal (Released)'}</span>
      </footer>
    </div>
  );
}
