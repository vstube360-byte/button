import { useCallback, useEffect, useRef } from 'react';

interface TactileButtonProps {
  isPressed: boolean;
  disabled?: boolean;
  rippleKey: number;
  idleLabel: string;
  pressedLabel: string;
  subLabel?: string;
  progressRatio?: number | null;
  onPressStart: () => void;
  onPressEnd: () => void;
}

export function TactileButton({
  isPressed,
  disabled = false,
  rippleKey,
  idleLabel,
  pressedLabel,
  subLabel,
  progressRatio = null,
  onPressStart,
  onPressEnd,
}: TactileButtonProps) {
  const activePointerIdRef = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const releasePointer = useCallback(() => {
    if (activePointerIdRef.current !== null) {
      activePointerIdRef.current = null;
      onPressEnd();
    }
  }, [onPressEnd]);

  useEffect(() => {
    const handleWindowRelease = () => releasePointer();
    const handleBlur = () => {
      activePointerIdRef.current = null;
      onPressEnd();
    };
    window.addEventListener('pointerup', handleWindowRelease);
    window.addEventListener('pointercancel', handleWindowRelease);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('pointerup', handleWindowRelease);
      window.removeEventListener('pointercancel', handleWindowRelease);
      window.removeEventListener('blur', handleBlur);
    };
  }, [onPressEnd, releasePointer]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerIdRef.current !== null) return;

    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
    onPressStart();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    activePointerIdRef.current = null;
    onPressEnd();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    onPressEnd();
  };

  // Prevent native context menu during long touch holds
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  // Circular SVG progress ring for Sprint countdown when provided
  const ringRadius = 136;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedProgress =
    progressRatio === null ? null : Math.max(0, Math.min(1, progressRatio));
  const strokeDashoffset =
    clampedProgress === null ? ringCircumference : ringCircumference * (1 - clampedProgress);

  return (
    <div className="relative flex items-center justify-center">
      {/* Subtle ambient studio green wash cast onto the desk when button is held green */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-12 rounded-full transition-opacity duration-150 ease-out"
        style={{
          background:
            'radial-gradient(circle, rgba(34, 197, 94, 0.28) 0%, rgba(22, 163, 74, 0.1) 42%, rgba(22, 163, 74, 0) 72%)',
          opacity: isPressed ? 1 : 0,
        }}
      />

      {/* Sculpted outer anodized housing plate */}
      <div className="switch-housing relative flex h-[300px] w-[300px] sm:h-[348px] sm:w-[348px] items-center justify-center rounded-[56px] sm:rounded-[68px]">
        {/* Four subtle corner fasteners */}
        <span
          aria-hidden="true"
          className="absolute top-5 left-5 h-2.5 w-2.5 rounded-full bg-[#a6aca1] shadow-[inset_0_1px_2px_rgba(23,26,22,0.45),0_1px_0_rgba(255,255,255,0.75)] sm:top-6 sm:left-6"
        />
        <span
          aria-hidden="true"
          className="absolute top-5 right-5 h-2.5 w-2.5 rounded-full bg-[#a6aca1] shadow-[inset_0_1px_2px_rgba(23,26,22,0.45),0_1px_0_rgba(255,255,255,0.75)] sm:top-6 sm:right-6"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-5 left-5 h-2.5 w-2.5 rounded-full bg-[#a6aca1] shadow-[inset_0_1px_2px_rgba(23,26,22,0.45),0_1px_0_rgba(255,255,255,0.75)] sm:bottom-6 sm:left-6"
        />
        <span
          aria-hidden="true"
          className="absolute right-5 bottom-5 h-2.5 w-2.5 rounded-full bg-[#a6aca1] shadow-[inset_0_1px_2px_rgba(23,26,22,0.45),0_1px_0_rgba(255,255,255,0.75)] sm:right-6 sm:bottom-6"
        />

        {/* Optional Sprint timer ring inlaid around the socket */}
        {clampedProgress !== null && (
          <svg
            aria-hidden="true"
            viewBox="0 0 300 300"
            className="pointer-events-none absolute h-[258px] w-[258px] -rotate-90 sm:h-[296px] sm:w-[296px]"
          >
            <circle
              cx="150"
              cy="150"
              r={ringRadius}
              fill="none"
              stroke="rgba(23,26,22,0.12)"
              strokeWidth="4"
            />
            <circle
              cx="150"
              cy="150"
              r={ringRadius}
              fill="none"
              stroke={isPressed ? '#16a34a' : '#15803d'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
        )}

        {/* Press ripple ring expanding on click down */}
        {rippleKey > 0 && (
          <span
            key={rippleKey}
            aria-hidden="true"
            className="animate-press-ripple pointer-events-none absolute h-[228px] w-[228px] rounded-full border-2 border-[#22c55e] sm:h-[262px] sm:w-[262px]"
          />
        )}

        {/* Recessed circular socket well */}
        <div className="switch-well relative flex h-[224px] w-[224px] sm:h-[258px] sm:w-[258px] items-center justify-center rounded-full">
          {/* Subtle green light bounce inside the dark socket when held */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-75"
            style={{
              boxShadow: 'inset 0 0 26px rgba(34, 197, 94, 0.55)',
              opacity: isPressed ? 1 : 0,
            }}
          />

          {/* Interactive 3D button cap + skirt */}
          <button
            ref={buttonRef}
            type="button"
            aria-pressed={isPressed}
            disabled={disabled}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onContextMenu={handleContextMenu}
            className={[
              'switch-focus relative h-[196px] w-[196px] sm:h-[226px] sm:w-[226px] rounded-full outline-none',
              disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
            ].join(' ')}
          >
            {/* Stationary shadow/skirt base that makes depression unmistakable */}
            <span
              aria-hidden="true"
              className={[
                'absolute inset-x-0 bottom-0 top-3 rounded-full transition-colors duration-75',
                isPressed ? 'keycap-base-green' : 'keycap-base-normal',
              ].join(' ')}
            />

            {/* Moving top cap surface */}
            <span
              className={[
                'absolute inset-x-0 top-0 bottom-3 flex flex-col items-center justify-center rounded-full',
                isPressed
                  ? 'keycap-top-green keycap-travel translate-y-[10px]'
                  : 'keycap-top-normal keycap-travel-release translate-y-0',
              ].join(' ')}
            >
              {/* Subtle concave inner thumb-dish ring */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[14px] rounded-full transition-colors duration-75"
                style={{
                  border: isPressed
                    ? '1px solid rgba(220, 252, 231, 0.28)'
                    : '1px solid rgba(23, 26, 22, 0.06)',
                }}
              />

              {/* Explicit non-hue-only state label */}
              <span
                className={[
                  'font-[family-name:var(--font-display)] text-[clamp(2rem,4vw,2.65rem)] font-semibold tracking-[-0.02em] leading-none transition-colors duration-75',
                  isPressed ? 'text-white drop-shadow-[0_1px_2px_rgba(20,83,45,0.45)]' : 'text-[#171a16]',
                ].join(' ')}
              >
                {isPressed ? pressedLabel : idleLabel}
              </span>

              {subLabel && (
                <span
                  className={[
                    'mt-2 font-[family-name:var(--font-mono)] text-xs font-medium tracking-[0.01em] tabular-nums transition-colors duration-75',
                    isPressed ? 'text-[#dcfce7]' : 'text-[#555c54]',
                  ].join(' ')}
                >
                  {subLabel}
                </span>
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
