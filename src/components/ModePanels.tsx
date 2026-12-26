import { RotateCcw } from 'lucide-react';

export type GameMode = 'free' | 'sprint' | 'precision';

export type SprintPhase = 'READY' | 'PLAYING' | 'FINISHED';

export interface PrecisionAttempt {
  targetMs: number;
  actualMs: number;
  deltaMs: number;
  rating: 'Perfect' | 'Close' | 'Good' | 'Off';
}

interface ModeSelectorProps {
  mode: GameMode;
  onChangeMode: (mode: GameMode) => void;
}

const MODES: { id: GameMode; label: string }[] = [
  { id: 'free', label: 'Free Play' },
  { id: 'sprint', label: 'Sprint 10s' },
  { id: 'precision', label: 'Precision Hold' },
];

export function ModeSelector({ mode, onChangeMode }: ModeSelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="Game mode"
      className="inline-flex items-center gap-1 rounded-xl bg-[#e3e5df] p-1"
    >
      {MODES.map((item) => {
        const active = mode === item.id;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChangeMode(item.id)}
            className={[
              'focus-ring whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-150',
              active
                ? 'bg-white text-[#171a16] shadow-[0_1px_3px_rgba(23,26,22,0.12)]'
                : 'text-[#555c54] hover:text-[#171a16]',
            ].join(' ')}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

interface FreePlayReadoutProps {
  sessionPresses: number;
  totalPresses: number;
  lastHoldMs: number | null;
  longestHoldMs: number;
  onResetSession: () => void;
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)}s`;
}

export function FreePlayReadout({
  sessionPresses,
  totalPresses,
  lastHoldMs,
  longestHoldMs,
  onResetSession,
}: FreePlayReadoutProps) {
  return (
    <div className="w-full max-w-2xl border-t border-[rgba(23,26,22,0.1)] pt-5">
      <div className="grid grid-cols-2 gap-y-4 sm:grid-cols-4 sm:gap-6">
        <MetricCell label="Session presses" value={sessionPresses.toLocaleString()} />
        <MetricCell label="Last hold" value={lastHoldMs === null ? '—' : formatSeconds(lastHoldMs)} />
        <MetricCell label="Longest hold" value={longestHoldMs > 0 ? formatSeconds(longestHoldMs) : '—'} />
        <MetricCell label="All-time presses" value={totalPresses.toLocaleString()} />
      </div>

      {sessionPresses > 0 && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onResetSession}
            className="focus-ring inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-[#555c54] transition-colors hover:bg-[#e5e7e1] hover:text-[#171a16]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset counter
          </button>
        </div>
      )}
    </div>
  );
}

interface SprintReadoutProps {
  phase: SprintPhase;
  presses: number;
  remainingMs: number;
  bestSprintCount: number;
  durationMs: number;
  onRestart: () => void;
}

export function SprintReadout({
  phase,
  presses,
  remainingMs,
  bestSprintCount,
  durationMs,
  onRestart,
}: SprintReadoutProps) {
  const elapsedSec = Math.max(0.01, (durationMs - remainingMs) / 1000);
  const cps = phase === 'READY' ? 0 : presses / elapsedSec;
  const isNewRecord = phase === 'FINISHED' && presses > 0 && presses >= bestSprintCount;

  return (
    <div className="w-full max-w-2xl border-t border-[rgba(23,26,22,0.1)] pt-5">
      <div className="grid grid-cols-2 gap-y-4 sm:grid-cols-4 sm:gap-6">
        <MetricCell label="Time left" value={formatSeconds(remainingMs)} emphasize={phase === 'PLAYING'} />
        <MetricCell label="Presses" value={presses.toLocaleString()} />
        <MetricCell label="Rate" value={`${cps.toFixed(1)}/s`} />
        <MetricCell label="Best 10s" value={bestSprintCount > 0 ? bestSprintCount.toLocaleString() : '—'} />
      </div>

      <div className="mt-5 flex flex-col items-center gap-3">
        {phase === 'READY' && (
          <p className="text-sm text-[#555c54]">
            Press the button or hit Space to start the 10-second clock.
          </p>
        )}

        {phase === 'FINISHED' && (
          <>
            <p className="text-sm font-medium text-[#171a16]">
              Finished with <span className="font-[family-name:var(--font-mono)] tabular-nums">{presses}</span> green presses ({(presses / (durationMs / 1000)).toFixed(1)}/s)
              {isNewRecord ? ' · Best score' : ''}
            </p>
            <button
              type="button"
              onClick={onRestart}
              className="focus-ring inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#15803d] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#166534]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Play Again
            </button>
          </>
        )}

        {phase === 'PLAYING' && (
          <button
            type="button"
            onClick={onRestart}
            className="focus-ring inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-[#555c54] transition-colors hover:bg-[#e5e7e1] hover:text-[#171a16]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restart sprint
          </button>
        )}
      </div>
    </div>
  );
}

interface PrecisionReadoutProps {
  targetMs: number;
  lastAttempt: PrecisionAttempt | null;
  streak: number;
  bestDeltaMs: number | null;
  bestStreak: number;
  onNextTarget: () => void;
}

export function PrecisionReadout({
  targetMs,
  lastAttempt,
  streak,
  bestDeltaMs,
  bestStreak,
  onNextTarget,
}: PrecisionReadoutProps) {
  return (
    <div className="w-full max-w-2xl border-t border-[rgba(23,26,22,0.1)] pt-5">
      <div className="grid grid-cols-2 gap-y-4 sm:grid-cols-4 sm:gap-6">
        <MetricCell label="Target hold" value={formatSeconds(targetMs)} emphasize />
        <MetricCell
          label="Last error"
          value={lastAttempt ? `${lastAttempt.deltaMs === 0 ? '' : lastAttempt.actualMs > lastAttempt.targetMs ? '+' : '-'}${Math.round(Math.abs(lastAttempt.deltaMs))} ms` : '—'}
        />
        <MetricCell label="Streak" value={`${streak} · Best ${bestStreak}`} />
        <MetricCell label="Best error" value={bestDeltaMs === null ? '—' : `${Math.round(bestDeltaMs)} ms`} />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
        {lastAttempt ? (
          <p className="text-[#171a16]">
            <span className="font-semibold">{lastAttempt.rating}</span>
            <span aria-hidden="true" className="mx-2 text-[#8d948a]">·</span>
            <span className="text-[#555c54]">
              Held <span className="font-[family-name:var(--font-mono)] tabular-nums text-[#171a16]">{formatSeconds(lastAttempt.actualMs)}</span> against {formatSeconds(lastAttempt.targetMs)}
            </span>
          </p>
        ) : (
          <p className="text-[#555c54]">
            Hold the button green and release as close to {formatSeconds(targetMs)} as you can.
          </p>
        )}

        <button
          type="button"
          onClick={onNextTarget}
          className="focus-ring inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-[#15803d] transition-colors hover:bg-[#e5e7e1]"
        >
          New target
        </button>
      </div>
    </div>
  );
}

interface MetricCellProps {
  label: string;
  value: string;
  emphasize?: boolean;
}

function MetricCell({ label, value, emphasize = false }: MetricCellProps) {
  return (
    <div className="flex flex-col items-center text-center">
      <span className="text-xs font-medium text-[#555c54]">{label}</span>
      <span
        className={[
          'mt-1 font-[family-name:var(--font-mono)] text-xl font-semibold tabular-nums tracking-[-0.02em] sm:text-2xl',
          emphasize ? 'text-[#15803d]' : 'text-[#171a16]',
        ].join(' ')}
      >
        {value}
      </span>
    </div>
  );
}
