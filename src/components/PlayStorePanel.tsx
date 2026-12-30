import { useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  Calculator,
  Camera,
  Check,
  Clock,
  Code2,
  Compass,
  Cpu,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Film,
  Gamepad2,
  Globe,
  Headphones,
  MessageSquare,
  Music,
  Palette,
  Play,
  Search,
  Sparkles,
  StickyNote,
  Terminal,
  Trash2,
  Video,
} from 'lucide-react';
import { STORE_APPS, type StoreApp, type StoreIconName } from '../data/storeApps';
import type { WindowId } from '../types/os';

const STORE_CATEGORIES = [
  'All',
  'Built-in',
  'Games',
  'Productivity',
  'Media',
  'Creative',
  'Utilities',
  'Web',
] as const;

export function renderStoreIcon(icon: StoreIconName, className = 'h-4 w-4') {
  switch (icon) {
    case 'Gamepad2':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'ExternalLink':
      return <ExternalLink className={className} aria-hidden="true" />;
    case 'Calculator':
      return <Calculator className={className} aria-hidden="true" />;
    case 'StickyNote':
      return <StickyNote className={className} aria-hidden="true" />;
    case 'Music':
      return <Music className={className} aria-hidden="true" />;
    case 'Terminal':
      return <Terminal className={className} aria-hidden="true" />;
    case 'Camera':
      return <Camera className={className} aria-hidden="true" />;
    case 'Clock':
      return <Clock className={className} aria-hidden="true" />;
    case 'BookOpen':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'Video':
      return <Video className={className} aria-hidden="true" />;
    case 'Palette':
      return <Palette className={className} aria-hidden="true" />;
    case 'Code2':
      return <Code2 className={className} aria-hidden="true" />;
    case 'MessageSquare':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'Film':
      return <Film className={className} aria-hidden="true" />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet className={className} aria-hidden="true" />;
    case 'Box':
      return <Box className={className} aria-hidden="true" />;
    case 'Globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'Cpu':
      return <Cpu className={className} aria-hidden="true" />;
    case 'Headphones':
      return <Headphones className={className} aria-hidden="true" />;
    case 'Compass':
    default:
      return <Compass className={className} aria-hidden="true" />;
  }
}

interface PlayStorePanelProps {
  installedIds: string[];
  supportsV11?: boolean;
  onRequestUpdate11?: () => void;
  onInstall: (id: string) => void;
  onUninstall: (id: string) => void;
  onOpenAppLibrary: () => void;
  onLaunchWindow: (id: WindowId) => void;
}

export function PlayStorePanel({
  installedIds,
  supportsV11 = true,
  onRequestUpdate11,
  onInstall,
  onUninstall,
  onOpenAppLibrary,
  onLaunchWindow,
}: PlayStorePanelProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof STORE_CATEGORIES)[number]>('All');

  const featuredApps = useMemo(
    () => STORE_APPS.filter((app) => app.featured && app.launchWindow),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STORE_APPS.filter((app) => {
      const catOk =
        category === 'All'
          ? true
          : category === 'Built-in'
          ? Boolean(app.launchWindow)
          : app.category === category;
      const queryOk =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.developer.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [query, category]);

  const handleOpenOrInstall = (app: StoreApp) => {
    if (app.id === 'browser' && !supportsV11) {
      onRequestUpdate11?.();
      return;
    }
    if (!installedIds.includes(app.id)) {
      onInstall(app.id);
    }
    if (app.launchWindow) {
      onLaunchWindow(app.launchWindow);
    }
  };

  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Google Play &amp; FOGI Store
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {STORE_APPS.length} curated apps · install built-in workspaces or get official packages.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAppLibrary}
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer whitespace-nowrap shrink-0"
        >
          View Library ({installedIds.length})
        </button>
      </div>

      {/* Featured Launchable FOGI OS 1.2 Apps */}
      {!query && category === 'All' && (
        <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3 dark:border-blue-900/50 dark:bg-blue-950/25">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Featured in FOGI OS 1.2</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {featuredApps.slice(0, 6).map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => handleOpenOrInstall(app)}
                className="flex items-center gap-2 rounded-lg border border-white/80 bg-white/90 px-2.5 py-2 text-left hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900/85 dark:hover:border-blue-500 transition-colors cursor-pointer min-w-0"
              >
                <div
                  style={{ backgroundColor: app.accent }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                >
                  {renderStoreIcon(app.icon, 'h-3.5 w-3.5')}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                    {app.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Open app
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${STORE_APPS.length} games, creative tools, browsers, and utilities...`}
          className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
        />
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
        {STORE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              category === cat
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No matching apps found.
          </div>
        ) : (
          filtered.map((app) => {
            const installed = installedIds.includes(app.id);
            const isExternal = Boolean(app.externalUrl);
            const requires11 = app.id === 'browser' && !supportsV11;
            return (
              <div key={app.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    style={{ backgroundColor: app.accent }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                  >
                    {renderStoreIcon(app.icon, 'h-4 w-4')}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {app.name}
                      </span>
                      {installed && !isExternal && !requires11 && (
                        <Check className="h-3 w-3 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {app.category} · {app.sizeLabel} · {app.developer}
                    </div>
                    <div className="text-[11px] text-slate-500/90 dark:text-slate-400/90 mt-0.5 leading-snug">
                      {app.description}
                    </div>
                  </div>
                </div>

                {requires11 ? (
                  <button
                    type="button"
                    onClick={() => onRequestUpdate11?.()}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <span>Needs 1.1+</span>
                  </button>
                ) : isExternal ? (
                  <a
                    href={app.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span>Official Site</span>
                  </a>
                ) : installed ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {app.launchWindow && (
                      <button
                        type="button"
                        onClick={() => onLaunchWindow(app.launchWindow!)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-500 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>Open</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUninstall(app.id)}
                      aria-label={`Remove ${app.name}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onInstall(app.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>Install</span>
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
