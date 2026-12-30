import { useEffect, useMemo, useState } from 'react';
import { Check, Download, History, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import { DesktopPreview } from './components/DesktopPreview';
import { DownloadAndGuide } from './components/DownloadAndGuide';
import { TopNav } from './components/TopNav';
import { UpdateLogSection } from './components/UpdateLogSection';
import { DEFAULT_TASKBAR_SETTINGS } from './data/osData';
import type { IsoEditionId, TaskbarSettings, ThemeMode } from './types/os';
import {
  computeSha256Hex,
  formatBytes,
  generateIsoImage,
  getIsoEditionMeta,
  triggerIsoDownload,
} from './utils/isoBuilder';

const STORAGE_KEYS = {
  theme: 'fogi_os_theme_v1',
  taskbar: 'fogi_os_taskbar_v1',
  bookmarks: 'fogi_os_saved_news_v1',
};

function loadInitialTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.theme);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function loadInitialTaskbar(): TaskbarSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.taskbar);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TaskbarSettings>;
      return { ...DEFAULT_TASKBAR_SETTINGS, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_TASKBAR_SETTINGS;
}

function loadInitialBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.bookmarks);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [taskbarSettings, setTaskbarSettings] = useState<TaskbarSettings>(loadInitialTaskbar);
  const [savedNewsIds, setSavedNewsIds] = useState<string[]>(loadInitialBookmarks);
  const [edition, setEdition] = useState<IsoEditionId>('standard');
  const [sha256, setSha256] = useState('');
  const [lastDownloadedName, setLastDownloadedName] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [openSettingsSignal, setOpenSettingsSignal] = useState(0);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.taskbar, JSON.stringify(taskbarSettings));
    } catch {
      // ignore
    }
  }, [taskbarSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(savedNewsIds));
    } catch {
      // ignore
    }
  }, [savedNewsIds]);

  // Generate real ISO-9660 volume bytes matching active edition, theme, and taskbar settings
  const isoPackage = useMemo(
    () => generateIsoImage(edition, theme, taskbarSettings),
    [edition, theme, taskbarSettings]
  );

  // Calculate real SHA-256 hash of generated ISO bytes
  useEffect(() => {
    let active = true;
    computeSha256Hex(isoPackage.bytes)
      .then((hash) => {
        if (active) setSha256(hash);
      })
      .catch(() => {
        if (active) setSha256('');
      });
    return () => {
      active = false;
    };
  }, [isoPackage.bytes]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4200);
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleChangeTaskbar = (next: Partial<TaskbarSettings>) => {
    setTaskbarSettings((prev) => ({ ...prev, ...next }));
  };

  const handleResetTaskbar = () => {
    setTaskbarSettings(DEFAULT_TASKBAR_SETTINGS);
    showToast('Taskbar settings reset to defaults.');
  };

  const handleToggleSaveNews = (id: string) => {
    setSavedNewsIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDownloadIso = (targetEdition?: IsoEditionId) => {
    const selected = targetEdition ?? edition;
    if (targetEdition && targetEdition !== edition) {
      setEdition(targetEdition);
    }
    const pkg =
      selected === edition
        ? isoPackage
        : generateIsoImage(selected, theme, taskbarSettings);
    triggerIsoDownload(pkg.bytes, pkg.filename);
    setLastDownloadedName(pkg.filename);
    showToast(`Downloading ${pkg.filename} (${formatBytes(pkg.sizeBytes)})`);
  };

  const handleOpenCustomizer = () => {
    const el = document.getElementById('desktop');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setOpenSettingsSignal((n) => n + 1);
  };

  const meta = getIsoEditionMeta(edition);

  return (
    <div id="top" className="min-h-screen bg-[#F4F6F9] text-slate-900 dark:bg-[#0B0E14] dark:text-slate-100 transition-colors duration-200">
      <TopNav onDownloadClick={() => handleDownloadIso(edition)} />

      <main>
        {/* Hero Proposition Band */}
        <section className="mx-auto max-w-[1320px] px-5 pt-10 pb-8 sm:px-8 sm:pt-14 sm:pb-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Foggy Book OS <span aria-hidden="true">·</span> FOGI OS 1.3.1 Main ISO <span aria-hidden="true">·</span> Mountable ISO-9660
              </div>
              <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.65rem)] font-bold leading-[1.06] tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                macOS clarity meets Windows productivity.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
                Try the live Foggy Book OS desktop below—complete with a floating customizable taskbar, hamburger home dashboard, top-right clock, and built-in News and Google News. Download the ISO image anytime.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadIso(edition)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download {meta.filename}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenCustomizer}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131823] px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Customize Taskbar</span>
              </button>

              <a
                href="#update-log"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131823] px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <History className="h-4 w-4" aria-hidden="true" />
                <span>Update Log</span>
              </a>

              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex h-[42px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131823] px-3.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4" aria-hidden="true" />
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Interactive Live OS Desktop Stage */}
        <section id="desktop" className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8 scroll-mt-20">
          <DesktopPreview
            theme={theme}
            onToggleTheme={handleToggleTheme}
            taskbarSettings={taskbarSettings}
            onChangeTaskbar={handleChangeTaskbar}
            onResetTaskbar={handleResetTaskbar}
            edition={edition}
            isoFiles={isoPackage.files}
            isoSizeBytes={isoPackage.sizeBytes}
            isoFilename={isoPackage.filename}
            onDownloadIso={handleDownloadIso}
            savedNewsIds={savedNewsIds}
            onToggleSaveNews={handleToggleSaveNews}
            openSettingsSignal={openSettingsSignal}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Try it live: drag any window edge to resize, click Expand/Shrink for full screen, change wallpapers in Settings, or play Games.
            </span>
            <span className="font-mono tabular-nums">
              {isoPackage.filename} · {formatBytes(isoPackage.sizeBytes)}
            </span>
          </div>
        </section>

        {/* Downloads, Live ISO Inspector, Showcase & Setup Guide */}
        <DownloadAndGuide
          edition={edition}
          onSelectEdition={setEdition}
          isoFiles={isoPackage.files}
          isoSizeBytes={isoPackage.sizeBytes}
          sha256={sha256}
          onDownloadIso={handleDownloadIso}
          lastDownloadedName={lastDownloadedName}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenCustomizer={handleOpenCustomizer}
        />

        {/* Website & ISO Release Update Log */}
        <UpdateLogSection />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-[#0D111A]/60">
        <div className="mx-auto flex max-w-[1320px] flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 py-8 sm:px-8 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
              FOGI OS
            </span>
            <span aria-hidden="true">·</span>
            <span>Foggy Book OS 1.3.1 (Main ISO)</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#desktop" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Live Desktop
            </a>
            <a href="#downloads" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Downloads
            </a>
            <a href="#install-guide" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Install Guide
            </a>
            <a href="#update-log" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Update Log
            </a>
            <button
              type="button"
              onClick={() => handleDownloadIso(edition)}
              className="font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
            >
              Download ISO
            </button>
          </div>
        </div>
      </footer>

      {/* Download Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 shadow-xl backdrop-blur-md"
        >
          <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
