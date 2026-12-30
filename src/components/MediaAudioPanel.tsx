import { useEffect, useRef, useState } from 'react';
import { Headphones, Pause, Play, RotateCcw, Timer, Volume2 } from 'lucide-react';

type SoundMode = 'rain' | 'fjord' | 'chime';

const TRACKS: { id: SoundMode; name: string; subtitle: string }[] = [
  { id: 'rain', name: 'Misty Lake Rain', subtitle: 'Filtered soft rain soundscape' },
  { id: 'fjord', name: 'Aurora Fjord Drone', subtitle: 'Warm harmonic ambient chord' },
  { id: 'chime', name: 'Alpine Mist Breeze', subtitle: 'Gentle wind & airy overtone' },
];

export function MediaAudioPanel() {
  const [track, setTrack] = useState<SoundMode>('rain');
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(35);
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const stopNodesRef = useRef<(() => void) | null>(null);

  const stopSound = () => {
    if (stopNodesRef.current) {
      stopNodesRef.current();
      stopNodesRef.current = null;
    }
    setIsPlaying(false);
  };

  const startSound = (mode: SoundMode) => {
    stopSound();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioCtxRef.current ?? new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const masterGain = ctx.createGain();
      masterGain.gain.value = (volume / 100) * 0.25;
      masterGain.connect(ctx.destination);
      gainRef.current = masterGain;

      const cleanups: (() => void)[] = [];

      if (mode === 'rain' || mode === 'chime') {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.04 * white) / 1.04;
          data[i] = lastOut * 2.2;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
        filter.frequency.value = mode === 'rain' ? 900 : 420;
        filter.Q.value = mode === 'rain' ? 0.65 : 1.1;

        noise.connect(filter);
        filter.connect(masterGain);
        noise.start();
        cleanups.push(() => {
          try {
            noise.stop();
            noise.disconnect();
          } catch {
            // ignore
          }
        });
      }

      if (mode === 'fjord' || mode === 'chime') {
        const freqs = mode === 'fjord' ? [110, 164.81, 220, 277.18] : [220, 329.63];
        freqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const oscGain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          oscGain.gain.value = mode === 'fjord' ? 0.12 / (idx + 1) : 0.04;
          osc.connect(oscGain);
          oscGain.connect(masterGain);
          osc.start();
          cleanups.push(() => {
            try {
              osc.stop();
              osc.disconnect();
            } catch {
              // ignore
            }
          });
        });
      }

      stopNodesRef.current = () => cleanups.forEach((fn) => fn());
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = (volume / 100) * 0.25;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      if (stopNodesRef.current) stopNodesRef.current();
    };
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setFocusSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const mins = String(Math.floor(focusSeconds / 60)).padStart(2, '0');
  const secs = String(focusSeconds % 60).padStart(2, '0');

  return (
    <div className="space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white">
            <Headphones className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Calm Audio &amp; Focus Timer
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Built-in ambient synthesizer + study session timer.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => (isPlaying ? stopSound() : startSound(track))}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer ${
            isPlaying ? 'bg-rose-600 hover:bg-rose-500' : 'bg-violet-600 hover:bg-violet-500'
          }`}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{isPlaying ? 'Pause Sound' : 'Play Sound'}</span>
        </button>
      </div>

      <div className="space-y-1.5">
        {TRACKS.map((item) => {
          const active = track === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTrack(item.id);
                if (isPlaying) startSound(item.id);
              }}
              className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/35'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">{item.name}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.subtitle}</div>
              </div>
              <span className="font-mono text-[11px] font-medium text-violet-600 dark:text-violet-400">
                {active && isPlaying ? 'Playing' : active ? 'Selected' : 'Select'}
              </span>
            </button>
          );
        })}
      </div>

      <label className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/50">
        <Volume2 className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
        <input
          type="range"
          min={5}
          max={100}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="flex-1 accent-violet-600 cursor-pointer"
        />
        <span className="w-9 text-right font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
          {volume}%
        </span>
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="flex items-center gap-2.5">
          <Timer className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Focus Timer</div>
            <div className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {mins}:{secs}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTimerRunning((v) => !v)}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
          >
            {timerRunning ? 'Pause' : 'Start 25m'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTimerRunning(false);
              setFocusSeconds(25 * 60);
            }}
            aria-label="Reset Focus Timer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-200/70 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
