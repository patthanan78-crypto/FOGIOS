import { useEffect, useRef, useState } from 'react';

interface BootScreenProps {
  onComplete: () => void;
  title?: string;
  subtitle?: string;
}

/**
 * Calm, ordinary PC-style boot loading screen modeled after macOS & Windows:
 * deep obsidian canvas, crisp geometric FOGI OS emblem, smooth progress bar,
 * and clean fade-out into the desktop.
 */
export function BootScreen({
  onComplete,
  title = 'Foggy Book OS',
  subtitle = 'Starting FOGI OS · Click to skip',
}: BootScreenProps) {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const start = performance.now();
    const duration = 2000;
    let rafId = 0;
    let finishTimeout = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      // Natural eased boot progress curve
      const eased =
        ratio < 0.7
          ? (ratio / 0.7) * 0.78
          : 0.78 + ((ratio - 0.7) / 0.3) * 0.22;
      setProgress(Math.round(eased * 100));

      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setFading(true);
        finishTimeout = window.setTimeout(() => onCompleteRef.current(), 280);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (finishTimeout) window.clearTimeout(finishTimeout);
    };
  }, []);

  return (
    <div
      onClick={() => {
        setFading(true);
        window.setTimeout(() => onCompleteRef.current(), 160);
      }}
      role="status"
      aria-label={title}
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#06090F] text-white transition-opacity duration-300 cursor-pointer select-none ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Minimal geometric Foggy Book horizon emblem */}
      <svg
        width="64"
        height="64"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="mb-6"
      >
        <rect x="6" y="10" width="52" height="44" rx="12" fill="#111827" stroke="#334155" strokeWidth="1.5" />
        <path d="M16 36 C22 25, 30 25, 36 33 C40 28, 45 28, 48 36" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="16" y1="42" x2="48" y2="42" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
      </svg>

      <div className="font-display text-xl font-semibold tracking-tight text-white">
        {title}
      </div>

      {/* Smooth ordinary PC boot progress bar */}
      <div className="mt-7 h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
        <div
          style={{ width: `${progress}%` }}
          className="h-full rounded-full bg-white transition-[width] duration-75 ease-out"
        />
      </div>

      <div className="mt-3 text-[11px] text-slate-400">
        {subtitle}
      </div>
    </div>
  );
}
