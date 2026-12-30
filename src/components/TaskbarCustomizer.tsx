import { useRef } from 'react';
import { Download, Image as ImageIcon, Moon, RotateCcw, Sun, Upload } from 'lucide-react';
import { ACCENT_SWATCHES, WALLPAPER_PRESETS } from '../data/osData';
import type {
  TaskbarAlignment,
  TaskbarCorner,
  TaskbarPosition,
  TaskbarSettings,
  TaskbarSize,
  ThemeMode,
  WallpaperId,
} from '../types/os';

interface TaskbarCustomizerProps {
  settings: TaskbarSettings;
  theme: ThemeMode;
  wallpaperId: WallpaperId;
  customWallpaper: string | null;
  onSelectWallpaper: (id: WallpaperId) => void;
  onUploadWallpaper: (dataUrl: string) => void;
  onChange: (next: Partial<TaskbarSettings>) => void;
  onToggleTheme: () => void;
  onReset: () => void;
  onExportCustomIso: () => void;
}

function SegmentedOption<T extends string>({
  value,
  options,
  onSelect,
}: {
  value: T;
  options: { value: T; label: string }[];
  onSelect: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onSelect(opt.value)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{label}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          } mt-0.5`}
        />
      </button>
    </div>
  );
}

export function TaskbarCustomizer({
  settings,
  theme,
  wallpaperId,
  customWallpaper,
  onSelectWallpaper,
  onUploadWallpaper,
  onChange,
  onToggleTheme,
  onReset,
  onExportCustomIso,
}: TaskbarCustomizerProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadWallpaper(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Wallpaper, Taskbar &amp; Appearance
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Change your live desktop wallpaper or customize the floating taskbar.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </div>

      {/* Desktop Wallpaper Picker */}
      <div className="space-y-2.5 border-b border-slate-200/80 pb-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Desktop Wallpaper</span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>Upload Photo</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {WALLPAPER_PRESETS.map((wp) => {
            const active = wallpaperId === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onSelectWallpaper(wp.id)}
                className={`group flex flex-col items-center gap-1 rounded-lg p-1 transition-all cursor-pointer ${
                  active
                    ? 'ring-2 ring-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="relative h-10 w-full overflow-hidden rounded-md border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-sky-200 via-slate-100 to-slate-800">
                  {wp.src ? (
                    <img
                      src={wp.src}
                      alt={wp.label}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-slate-800">
                      Auto
                    </div>
                  )}
                </div>
                <span className="max-w-full truncate text-[10px] font-medium text-slate-700 dark:text-slate-300">
                  {wp.label}
                </span>
              </button>
            );
          })}

          {customWallpaper && (
            <button
              type="button"
              onClick={() => onSelectWallpaper('custom')}
              className={`group flex flex-col items-center gap-1 rounded-lg p-1 transition-all cursor-pointer ${
                wallpaperId === 'custom'
                  ? 'ring-2 ring-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <div className="relative h-10 w-full overflow-hidden rounded-md border border-slate-200 dark:border-slate-700">
                <img
                  src={customWallpaper}
                  alt="Custom uploaded wallpaper"
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="max-w-full truncate text-[10px] font-medium text-slate-700 dark:text-slate-300">
                Custom
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Position & Alignment */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Taskbar Position
          </div>
          <SegmentedOption<TaskbarPosition>
            value={settings.position}
            options={[
              { value: 'bottom', label: 'Bottom' },
              { value: 'top', label: 'Top' },
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
            ]}
            onSelect={(position) => onChange({ position })}
          />
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Icon Alignment
          </div>
          <SegmentedOption<TaskbarAlignment>
            value={settings.alignment}
            options={[
              { value: 'center', label: 'Centered' },
              { value: 'start', label: 'Start' },
            ]}
            onSelect={(alignment) => onChange({ alignment })}
          />
        </div>
      </div>

      {/* Size & Corner */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Dock Scale
          </div>
          <SegmentedOption<TaskbarSize>
            value={settings.size}
            options={[
              { value: 'compact', label: 'Compact' },
              { value: 'standard', label: 'Standard' },
              { value: 'large', label: 'Large' },
            ]}
            onSelect={(size) => onChange({ size })}
          />
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Corner Geometry
          </div>
          <SegmentedOption<TaskbarCorner>
            value={settings.cornerStyle}
            options={[
              { value: 'rounded', label: 'Rounded' },
              { value: 'soft', label: 'Soft' },
              { value: 'sharp', label: 'Crisp' },
            ]}
            onSelect={(cornerStyle) => onChange({ cornerStyle })}
          />
        </div>
      </div>

      {/* Surface Sliders */}
      <div className="grid gap-4 sm:grid-cols-2 border-t border-slate-200/80 pt-4 dark:border-slate-800">
        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Surface Opacity</span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {settings.opacity}%
            </span>
          </div>
          <input
            type="range"
            min={45}
            max={96}
            value={settings.opacity}
            onChange={(e) => onChange({ opacity: Number(e.target.value) })}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Glass Blur</span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {settings.blur}px
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={28}
            value={settings.blur}
            onChange={(e) => onChange({ blur: Number(e.target.value) })}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </label>
      </div>

      {/* Accent color */}
      <div className="space-y-2 border-t border-slate-200/80 pt-4 dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Active Indicator Color
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {ACCENT_SWATCHES.map((swatch) => {
            const active = settings.accentColor.toLowerCase() === swatch.value.toLowerCase();
            return (
              <button
                key={swatch.value}
                type="button"
                title={swatch.name}
                aria-label={`Set accent color to ${swatch.name}`}
                onClick={() => onChange({ accentColor: swatch.value })}
                style={{ backgroundColor: swatch.value }}
                className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                  active
                    ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-[#131823]'
                    : 'hover:scale-105 opacity-85 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Widget Toggles */}
      <div className="divide-y divide-slate-200/70 border-t border-slate-200/80 pt-2 dark:divide-slate-800/80 dark:border-slate-800">
        <ToggleRow
          label="Show News on Taskbar"
          description="Keep the Foggy Book News reader shortcut pinned."
          checked={settings.showNews}
          onToggle={() => onChange({ showNews: !settings.showNews })}
        />
        <ToggleRow
          label="Show Google News on Taskbar"
          description="Pin quick search and topic access to Google News."
          checked={settings.showGoogleNews}
          onToggle={() => onChange({ showGoogleNews: !settings.showGoogleNews })}
        />
        <ToggleRow
          label="Show App Labels"
          description="Display short titles beside icons on horizontal taskbars."
          checked={settings.showLabels}
          onToggle={() => onChange({ showLabels: !settings.showLabels })}
        />
        <ToggleRow
          label="Secondary Taskbar Clock"
          description="Show time on the floating taskbar in addition to top right."
          checked={settings.showClockInTaskbar}
          onToggle={() => onChange({ showClockInTaskbar: !settings.showClockInTaskbar })}
        />
        <ToggleRow
          label="Auto-Hide Taskbar"
          description="Tuck the taskbar away until you hover its edge."
          checked={settings.autoHide}
          onToggle={() => onChange({ autoHide: !settings.autoHide })}
        />
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>

        <button
          type="button"
          onClick={onExportCustomIso}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Save Settings in ISO</span>
        </button>
      </div>
    </div>
  );
}
