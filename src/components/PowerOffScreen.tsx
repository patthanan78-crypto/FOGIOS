import { useEffect, useState } from 'react';
import { Power, RotateCcw } from 'lucide-react';

interface PowerOffScreenProps {
  onPowerOn: () => void;
}

/**
 * Clean shutdown flow: brief "Shutting down..." fade followed by a powered-off
 * screen with Power On & Restart controls.
 */
export function PowerOffScreen({ onPowerOn }: PowerOffScreenProps) {
  const [stage, setStage] = useState<'shutting-down' | 'off'>('shutting-down');

  useEffect(() => {
    const id = window.setTimeout(() => setStage('off'), 1100);
    return () => window.clearTimeout(id);
  }, []);

  if (stage === 'shutting-down') {
    return (
      <div
        role="status"
        aria-label="Shutting down Foggy Book OS"
        className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#06090F] text-white select-none"
      >
        <Power className="h-7 w-7 text-slate-300 animate-pulse" aria-hidden="true" />
        <div className="mt-4 font-display text-sm font-medium text-slate-200">
          Shutting down Foggy Book OS...
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Foggy Book OS is powered off"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black text-white select-none"
    >
      <div className="text-xs text-slate-400">Foggy Book OS is powered off</div>
      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={onPowerOn}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Power className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Power On</span>
        </button>
        <button
          type="button"
          onClick={onPowerOn}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Restart</span>
        </button>
      </div>
    </div>
  );
}
