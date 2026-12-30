import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Calendar,
  Check,
  Compass,
  Disc3,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileJson,
  FileText,
  FolderOpen,
  Gamepad2,
  Globe,
  Headphones,
  Info,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Newspaper,
  Palette,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  SlidersHorizontal,
  StickyNote,
  Sun,
  SunMedium,
  Terminal,
  Video,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { BootScreen } from './BootScreen';
import { BrowserPanel } from './BrowserPanel';
import { CalculatorPanel } from './CalculatorPanel';
import { GamesPanel } from './GamesPanel';
import { MediaAudioPanel } from './MediaAudioPanel';
import { NotesPanel } from './NotesPanel';
import { PlayStorePanel, renderStoreIcon } from './PlayStorePanel';
import { PowerOffScreen } from './PowerOffScreen';
import { SketchPanel } from './SketchPanel';
import { TerminalPanel } from './TerminalPanel';
import { TikTokPanel } from './TikTokPanel';
import { STORE_APPS } from '../data/storeApps';
import { ASSETS, CURRENT_OS_VERSION, compareOsVersions } from '../data/osData';
import type {
  IsoEditionId,
  IsoVirtualFile,
  TaskbarSettings,
  ThemeMode,
  WallpaperId,
  WindowId,
  WindowRect,
  WindowState,
} from '../types/os';
import { formatBytes } from '../utils/isoBuilder';
import { GoogleNewsWindowContent, NewsWindowContent } from './NewsPanels';
import { OsWindowFrame } from './OsWindowFrame';
import { TaskbarCustomizer } from './TaskbarCustomizer';

interface DesktopPreviewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  taskbarSettings: TaskbarSettings;
  onChangeTaskbar: (next: Partial<TaskbarSettings>) => void;
  onResetTaskbar: () => void;
  edition: IsoEditionId;
  isoFiles: IsoVirtualFile[];
  isoSizeBytes: number;
  isoFilename: string;
  onDownloadIso: (targetEdition?: IsoEditionId) => void;
  savedNewsIds: string[];
  onToggleSaveNews: (id: string) => void;
  openSettingsSignal: number;
}

const LEGACY_STORAGE_KEYS = [
  'fogi_os_theme_v1',
  'fogi_os_taskbar_v1',
  'fogi_os_saved_news_v1',
  'fogi_os_installed_apps_v1',
  'fogi_os_wallpaper_v1',
  'fogi_os_wallpaper_custom_v1',
  'fogi_game_snake_best_v1',
  'fogi_game_breaker_best_v1',
  'fogi_game_memory_best_v1',
];

function detectInitialOsVersionState(): { version: string; pendingUpdate: string | null } {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const queryVer = (params.get('os') ?? params.get('version') ?? '').trim().replace(/^v/i, '');
      if (/^\d+\.\d+(\.\d+)?$/.test(queryVer)) {
        return {
          version: queryVer,
          pendingUpdate: compareOsVersions(CURRENT_OS_VERSION, queryVer) > 0 ? CURRENT_OS_VERSION : null,
        };
      }
    }
    const saved = localStorage.getItem('fogi_os_version_v1');
    if (saved) {
      return {
        version: saved,
        pendingUpdate: compareOsVersions(CURRENT_OS_VERSION, saved) > 0 ? CURRENT_OS_VERSION : null,
      };
    }
    const hasLegacyProfile = LEGACY_STORAGE_KEYS.some((key) => localStorage.getItem(key) !== null);
    if (hasLegacyProfile) {
      return {
        version: '1.0',
        pendingUpdate: CURRENT_OS_VERSION,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    version: CURRENT_OS_VERSION,
    pendingUpdate: null,
  };
}

const INITIAL_WINDOWS: Record<WindowId, WindowState> = {
  files: {
    id: 'files',
    title: 'Files — FOGI_OS_1_3_1',
    isOpen: false,
    isMinimized: false,
    zIndex: 10,
    x: 56,
    y: 58,
    width: 610,
    height: 410,
  },
  settings: {
    id: 'settings',
    title: 'Taskbar & Appearance',
    isOpen: false,
    isMinimized: false,
    zIndex: 12,
    x: 310,
    y: 62,
    width: 520,
    height: 460,
  },
  news: {
    id: 'news',
    title: 'Foggy Book News',
    isOpen: false,
    isMinimized: false,
    zIndex: 11,
    x: 110,
    y: 68,
    width: 520,
    height: 430,
  },
  'google-news': {
    id: 'google-news',
    title: 'Google News',
    isOpen: false,
    isMinimized: false,
    zIndex: 11,
    x: 190,
    y: 78,
    width: 500,
    height: 400,
  },
  'play-store': {
    id: 'play-store',
    title: 'Play Store',
    isOpen: false,
    isMinimized: false,
    zIndex: 13,
    x: 390,
    y: 54,
    width: 500,
    height: 440,
  },
  games: {
    id: 'games',
    title: 'FOGI Games Arcade',
    isOpen: false,
    isMinimized: false,
    zIndex: 15,
    x: 210,
    y: 52,
    width: 520,
    height: 495,
  },
  tiktok: {
    id: 'tiktok',
    title: 'TikTok — Official Launcher',
    isOpen: false,
    isMinimized: false,
    zIndex: 14,
    x: 260,
    y: 58,
    width: 500,
    height: 440,
  },
  browser: {
    id: 'browser',
    title: 'Mist Browser',
    isOpen: false,
    isMinimized: false,
    zIndex: 15,
    x: 160,
    y: 54,
    width: 590,
    height: 455,
  },
  installer: {
    id: 'installer',
    title: 'FOGI OS Installer (.ISO)',
    isOpen: true,
    isMinimized: false,
    zIndex: 14,
    x: 390,
    y: 66,
    width: 490,
    height: 365,
  },
  about: {
    id: 'about',
    title: 'About Foggy Book OS',
    isOpen: false,
    isMinimized: false,
    zIndex: 10,
    x: 240,
    y: 88,
    width: 440,
    height: 320,
  },
  notes: {
    id: 'notes',
    title: 'Foggy Notes',
    isOpen: false,
    isMinimized: false,
    zIndex: 14,
    x: 130,
    y: 60,
    width: 560,
    height: 415,
  },
  calc: {
    id: 'calc',
    title: 'Calculator',
    isOpen: false,
    isMinimized: false,
    zIndex: 14,
    x: 280,
    y: 72,
    width: 340,
    height: 445,
  },
  terminal: {
    id: 'terminal',
    title: 'FOGI Shell Terminal',
    isOpen: false,
    isMinimized: false,
    zIndex: 15,
    x: 150,
    y: 64,
    width: 580,
    height: 415,
  },
  music: {
    id: 'music',
    title: 'Calm Audio & Focus Timer',
    isOpen: false,
    isMinimized: false,
    zIndex: 14,
    x: 250,
    y: 70,
    width: 460,
    height: 415,
  },
  sketch: {
    id: 'sketch',
    title: 'Canvas Sketch Studio',
    isOpen: false,
    isMinimized: false,
    zIndex: 14,
    x: 140,
    y: 54,
    width: 590,
    height: 455,
  },
};

export function DesktopPreview({
  theme,
  onToggleTheme,
  taskbarSettings,
  onChangeTaskbar,
  onResetTaskbar,
  edition,
  isoFiles,
  isoSizeBytes,
  isoFilename,
  onDownloadIso,
  savedNewsIds,
  onToggleSaveNews,
  openSettingsSignal,
}: DesktopPreviewProps) {
  const desktopRef = useRef<HTMLDivElement>(null);
  const wifiPasswordInputRef = useRef<HTMLInputElement>(null);
  const [windows, setWindows] = useState<Record<WindowId, WindowState>>(INITIAL_WINDOWS);
  const [dashboardOpen, setDashboardOpen] = useState(true); // Open by default as requested
  const [dashboardSearch, setDashboardSearch] = useState('');
  const [clockOpen, setClockOpen] = useState(false);
  const [wifiOpen, setWifiOpen] = useState(false);
  const [wifiEnabled, setWifiEnabled] = useState(true);
  const [wifiConnectedSsid, setWifiConnectedSsid] = useState('Host Wi-Fi');
  const [wifiCustomSsid, setWifiCustomSsid] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiShowPassword, setWifiShowPassword] = useState(false);
  const [wifiFormError, setWifiFormError] = useState<string | null>(null);
  const [wifiNotice, setWifiNotice] = useState<string | null>(null);
  const [wifiBridgeLive, setWifiBridgeLive] = useState(false);
  const [wifiBridgeBusy, setWifiBridgeBusy] = useState(false);
  const [wifiShowHiddenInput, setWifiShowHiddenInput] = useState(false);
  const [wifiNearbyNetworks, setWifiNearbyNetworks] = useState<
    { ssid: string; signal: number; security: string; active?: boolean }[]
  >([
    { ssid: 'Host Wi-Fi', signal: 96, security: 'Open', active: true },
    { ssid: 'Home-5G', signal: 88, security: 'WPA2' },
    { ssid: 'Studio-Mesh', signal: 74, security: 'WPA2' },
    { ssid: 'Office-Guest', signal: 61, security: 'Open' },
  ]);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [now, setNow] = useState(() => new Date());
  const [selectedFileName, setSelectedFileName] = useState<string>('README.TXT');
  const [taskbarHovered, setTaskbarHovered] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isBooting, setIsBooting] = useState(true);
  const [isPoweredOff, setIsPoweredOff] = useState(false);
  const [installedAppIds, setInstalledAppIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('fogi_os_installed_apps_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return ['games-arcade', 'tiktok', 'notes', 'calc', 'terminal', 'music', 'sketch', 'browser'];
  });
  const [launchedNotice, setLaunchedNotice] = useState<string | null>(null);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightQuery, setSpotlightQuery] = useState('');
  const [controlsOpen, setControlsOpen] = useState(false);
  const [nightLight, setNightLight] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const spotlightInputRef = useRef<HTMLInputElement>(null);
  const [wallpaperId, setWallpaperId] = useState<WallpaperId>(() => {
    try {
      const saved = localStorage.getItem('fogi_os_wallpaper_v1');
      if (saved === 'auto' || saved === 'light' || saved === 'dark' || saved === 'aurora' || saved === 'sunrise' || saved === 'custom') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'auto';
  });
  const [customWallpaper, setCustomWallpaper] = useState<string | null>(() => {
    try {
      return localStorage.getItem('fogi_os_wallpaper_custom_v1');
    } catch {
      return null;
    }
  });
  const [initialOsState] = useState(detectInitialOsVersionState);
  const [installedOsVersion, setInstalledOsVersion] = useState<string>(initialOsState.version);
  const [pendingUpdateVersion, setPendingUpdateVersion] = useState<string | null>(initialOsState.pendingUpdate);
  const [declinedUpdateVersion, setDeclinedUpdateVersion] = useState<string | null>(null);
  const [isRestartingUpdate, setIsRestartingUpdate] = useState<string | null>(null);
  const [bootMessage, setBootMessage] = useState<{ title: string; subtitle: string } | null>(null);
  const [targetTestVersion, setTargetTestVersion] = useState('1.3.1');
  const [lastUpdateSummary, setLastUpdateSummary] = useState<string | null>(null);
  const isV11OrNewer = compareOsVersions(installedOsVersion, '1.1') >= 0;
  const isV13OrNewer = compareOsVersions(installedOsVersion, '1.3.0') >= 0;

  useEffect(() => {
    try {
      localStorage.setItem('fogi_os_wallpaper_v1', wallpaperId);
    } catch {
      // ignore
    }
  }, [wallpaperId]);

  useEffect(() => {
    try {
      if (customWallpaper) localStorage.setItem('fogi_os_wallpaper_custom_v1', customWallpaper);
    } catch {
      // ignore quota errors for very large uploaded images
    }
  }, [customWallpaper]);

  useEffect(() => {
    try {
      localStorage.setItem('fogi_os_installed_apps_v1', JSON.stringify(installedAppIds));
    } catch {
      // ignore
    }
  }, [installedAppIds]);

  useEffect(() => {
    try {
      localStorage.setItem('fogi_os_version_v1', installedOsVersion);
    } catch {
      // ignore
    }
  }, [installedOsVersion]);

  const handleDeclineUpdate = () => {
    setDeclinedUpdateVersion(pendingUpdateVersion);
    setPendingUpdateVersion(null);
    setLaunchedNotice('I Do not agree to update — kept FOGI OS ' + installedOsVersion + ' with zero changes.');
    window.setTimeout(() => setLaunchedNotice(null), 3500);
  };

  const handleAcceptUpdate = () => {
    if (!pendingUpdateVersion) return;
    const targetVer = pendingUpdateVersion;
    const prevVer = installedOsVersion;
    // Verify before & after user data/settings remain untouched
    const snapshotKeys = [
      'fogi_os_theme_v1',
      'fogi_os_taskbar_v1',
      'fogi_os_saved_news_v1',
      'fogi_os_installed_apps_v1',
      'fogi_os_wallpaper_v1',
      'fogi_os_wallpaper_custom_v1',
      'fogi_game_snake_best_v1',
      'fogi_game_breaker_best_v1',
      'fogi_game_memory_best_v1',
    ];
    const beforeSnapshot = snapshotKeys.map((k) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    });

    setInstalledOsVersion(targetVer);
    try {
      localStorage.setItem('fogi_os_version_v1', targetVer);
    } catch {
      // ignore
    }

    const allIntact = snapshotKeys.every((k, idx) => {
      try {
        return localStorage.getItem(k) === beforeSnapshot[idx];
      } catch {
        return true;
      }
    });

    setPendingUpdateVersion(null);
    setClockOpen(false);
    setWifiOpen(false);
    setDashboardOpen(false);

    const msg = allIntact
      ? `System restarted on FOGI OS ${targetVer} (from ${prevVer}). Verified: no data removed, no setting reset.`
      : `System restarted on FOGI OS ${targetVer}. User preferences preserved.`;
    setLastUpdateSummary(msg);

    // Restart the OS without touching user data or settings
    setIsRestartingUpdate(targetVer);
    setBootMessage({
      title: `Updating & Restarting FOGI OS ${targetVer}`,
      subtitle: 'Restarting system · All data & settings preserved',
    });
    window.setTimeout(() => {
      setIsRestartingUpdate(null);
      setIsBooting(true);
    }, 950);
  };

  // Global desktop keyboard shortcuts: Escape & Ctrl/Cmd+K Spotlight
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setClockOpen(false);
        setWifiOpen(false);
        setControlsOpen(false);
        setContextMenu(null);
        setSpotlightOpen((prev) => {
          const next = !prev;
          if (next) {
            window.setTimeout(() => spotlightInputRef.current?.focus(), 20);
          }
          return next;
        });
        return;
      }
      if (ev.key === 'Escape') {
        if (spotlightOpen) setSpotlightOpen(false);
        if (controlsOpen) setControlsOpen(false);
        if (contextMenu) setContextMenu(null);
        if (isFullscreen) setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, spotlightOpen, controlsOpen, contextMenu]);

  const downloadVirtualFile = (fileName: string) => {
    const target = isoFiles.find((f) => f.name === fileName);
    if (!target || target.name === 'FOGIBOOT.BIN') return;
    const mime = fileName.endsWith('.SH')
      ? 'text/x-shellscript'
      : fileName.endsWith('.JSON')
      ? 'application/json'
      : 'text/plain';
    const blob = new Blob([target.content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    setLaunchedNotice(`Downloaded ${fileName} from FOGI OS ${installedOsVersion}.`);
    window.setTimeout(() => setLaunchedNotice(null), 3200);
  };

  // Probe local Full-ISO Wi-Fi bridge (http://127.0.0.1:47321) when Wi-Fi menu opens on 1.3.0+
  useEffect(() => {
    if (!wifiOpen || !isV13OrNewer) return;
    let cancelled = false;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 1100);
    fetch('http://127.0.0.1:47321/api/wifi/status', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok) return;
        setWifiBridgeLive(true);
        setWifiEnabled(Boolean(data.radioEnabled));
        if (data.connectedSsid) setWifiConnectedSsid(String(data.connectedSsid));
        if (Array.isArray(data.networks) && data.networks.length > 0) {
          setWifiNearbyNetworks(data.networks);
        }
      })
      .catch(() => {
        if (!cancelled) setWifiBridgeLive(false);
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      cancelled = true;
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [wifiOpen, isV13OrNewer]);

  const handleScanNearbyWifi = async () => {
    setWifiFormError(null);
    setWifiNotice(null);
    if (!isV13OrNewer) return;
    setWifiBridgeBusy(true);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch('http://127.0.0.1:47321/api/wifi/scan', { signal: ctrl.signal });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) {
          setWifiBridgeLive(true);
          setWifiEnabled(Boolean(data.radioEnabled));
          if (data.connectedSsid) setWifiConnectedSsid(String(data.connectedSsid));
          if (Array.isArray(data.networks)) setWifiNearbyNetworks(data.networks);
          setWifiNotice(`Found ${Array.isArray(data.networks) ? data.networks.length : 0} nearby Wi-Fi networks.`);
          return;
        }
      }
    } catch {
      // Standard browser preview without local Full-ISO bridge
      setWifiBridgeLive(false);
      setWifiNotice('Preview scan ready. Boot Full 64-bit ISO (BUILD_OS.SH) for hardware nearby Wi-Fi.');
    } finally {
      window.clearTimeout(timer);
      setWifiBridgeBusy(false);
    }
  };

  const handleToggleWifiRadio = async () => {
    const next = !wifiEnabled;
    setWifiEnabled(next);
    setWifiFormError(null);
    setWifiNotice(null);
    if (isV13OrNewer && wifiBridgeLive) {
      setWifiBridgeBusy(true);
      try {
        const res = await fetch('http://127.0.0.1:47321/api/wifi/radio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: next }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.networks)) setWifiNearbyNetworks(data.networks);
          if (data.connectedSsid) setWifiConnectedSsid(String(data.connectedSsid));
        }
      } catch {
        // ignore fallback
      } finally {
        setWifiBridgeBusy(false);
      }
    }
  };

  const handleJoinWifiNetwork = async (targetSsid: string, pass: string, security: string) => {
    const cleanSsid = targetSsid.trim();
    if (!cleanSsid) {
      setWifiFormError('Enter a Wi-Fi network name.');
      return;
    }
    const needsPass = security !== 'Open' && cleanSsid !== 'Host Wi-Fi';
    if (needsPass && pass.length < 4) {
      setWifiFormError('Enter a Wi-Fi password (4+ characters).');
      return;
    }
    setWifiFormError(null);
    if (isV13OrNewer && wifiBridgeLive) {
      setWifiBridgeBusy(true);
      try {
        const res = await fetch('http://127.0.0.1:47321/api/wifi/connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ssid: cleanSsid, password: pass }),
        });
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          setWifiFormError(data?.error || `Could not connect to ${cleanSsid}.`);
          return;
        }
        setWifiConnectedSsid(cleanSsid);
        setWifiCustomSsid('');
        setWifiPassword('');
        setWifiShowHiddenInput(false);
        if (Array.isArray(data.networks)) setWifiNearbyNetworks(data.networks);
        setWifiNotice(`Connected to ${cleanSsid} (real Wi-Fi).`);
        return;
      } catch {
        setWifiFormError('Lost connection to Full-ISO Wi-Fi bridge.');
        return;
      } finally {
        setWifiBridgeBusy(false);
      }
    }
    setWifiConnectedSsid(cleanSsid);
    setWifiCustomSsid('');
    setWifiPassword('');
    setWifiShowHiddenInput(false);
    setWifiNotice(`Connected to ${cleanSsid}.`);
  };

  const openIsoFileDoc = (fileName: string) => {
    setSelectedFileName(fileName);
    openWindow('files');
  };

  // Live system clock & network online status
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Check /version.json so any running older OS version automatically gets an update popup to 1.1+
  useEffect(() => {
    let cancelled = false;
    const checkVersionManifest = async () => {
      let latest = CURRENT_OS_VERSION;
      try {
        const res = await fetch('/version.json', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { version?: unknown };
          if (typeof data.version === 'string' && data.version.trim()) {
            latest = data.version.trim();
          }
        }
      } catch {
        // Fallback to built-in CURRENT_OS_VERSION when offline
      }
      if (cancelled) return;
      if (
        compareOsVersions(latest, installedOsVersion) > 0 &&
        declinedUpdateVersion !== latest
      ) {
        setPendingUpdateVersion((curr) => curr ?? latest);
      }
    };
    void checkVersionManifest();
    return () => {
      cancelled = true;
    };
  }, [installedOsVersion, declinedUpdateVersion]);

  // Respond when hero "Customize Taskbar" button is clicked
  useEffect(() => {
    if (openSettingsSignal > 0) {
      openWindow('settings');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSettingsSignal]);

  const activeFile = useMemo(
    () => isoFiles.find((f) => f.name === selectedFileName) ?? isoFiles[0],
    [isoFiles, selectedFileName]
  );

  const normalizeZ = (
    curr: Record<WindowId, WindowState>,
    frontId: WindowId,
    override?: Partial<WindowState>
  ): Record<WindowId, WindowState> => {
    const others = (Object.keys(curr) as WindowId[])
      .filter((k) => k !== frontId)
      .sort((a, b) => curr[a].zIndex - curr[b].zIndex);
    const next = { ...curr };
    others.forEach((k, idx) => {
      next[k] = { ...curr[k], zIndex: 10 + idx };
    });
    next[frontId] = { ...curr[frontId], ...override, zIndex: 10 + others.length };
    return next;
  };

  const openWindow = (id: WindowId) => {
    setDashboardOpen(false);
    setClockOpen(false);
    setWifiOpen(false);
    setControlsOpen(false);
    setSpotlightOpen(false);
    setContextMenu(null);
    setWindows((curr) =>
      normalizeZ(curr, id, {
        isOpen: true,
        isMinimized: false,
      })
    );
  };

  const focusWindow = (id: WindowId) => {
    setWindows((curr) => normalizeZ(curr, id));
  };

  const closeWindow = (id: WindowId) => {
    setWindows((curr) => ({
      ...curr,
      [id]: { ...curr[id], isOpen: false, isMinimized: false },
    }));
  };

  const minimizeWindow = (id: WindowId) => {
    setWindows((curr) => ({
      ...curr,
      [id]: { ...curr[id], isMinimized: true },
    }));
  };

  const moveWindow = (id: WindowId, x: number, y: number) => {
    setWindows((curr) => ({
      ...curr,
      [id]: { ...curr[id], x, y },
    }));
  };

  const resizeWindow = (id: WindowId, rect: WindowRect) => {
    setWindows((curr) => ({
      ...curr,
      [id]: { ...curr[id], ...rect, isMaximized: false },
    }));
  };

  const toggleMaximizeWindow = (id: WindowId) => {
    setWindows((curr) => {
      const w = curr[id];
      if (w.isMaximized) {
        const restore = w.restoreRect ?? { x: w.x, y: w.y, width: w.width, height: w.height };
        return normalizeZ(curr, id, {
          ...restore,
          isMaximized: false,
          restoreRect: undefined,
        });
      }
      return normalizeZ(curr, id, {
        isMaximized: true,
        restoreRect: { x: w.x, y: w.y, width: w.width, height: w.height },
      });
    });
  };

  const activeWindow = useMemo(() => {
    const visible = Object.values(windows).filter((w) => w.isOpen && !w.isMinimized);
    if (visible.length === 0) return null;
    return visible.sort((a, b) => b.zIndex - a.zIndex)[0];
  }, [windows]);

  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const secondsString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateShort = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const dateLong = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const isVertical = taskbarSettings.position === 'left' || taskbarSettings.position === 'right';
  const radiusClass =
    taskbarSettings.cornerStyle === 'rounded'
      ? 'rounded-2xl'
      : taskbarSettings.cornerStyle === 'soft'
      ? 'rounded-xl'
      : 'rounded-md';

  const iconPadClass =
    taskbarSettings.size === 'compact'
      ? 'p-1.5'
      : taskbarSettings.size === 'large'
      ? 'p-2'
      : 'p-1.5';

  const iconSizeClass =
    taskbarSettings.size === 'compact'
      ? 'h-3.5 w-3.5'
      : taskbarSettings.size === 'large'
      ? 'h-5 w-5'
      : 'h-[18px] w-[18px]';

  const taskbarSurfaceStyle: React.CSSProperties = {
    backgroundColor:
      theme === 'dark'
        ? `rgba(15, 21, 32, ${taskbarSettings.opacity / 100})`
        : `rgba(255, 255, 255, ${taskbarSettings.opacity / 100})`,
    backdropFilter: `blur(${taskbarSettings.blur}px)`,
    WebkitBackdropFilter: `blur(${taskbarSettings.blur}px)`,
  };

  const taskbarPosClass = (() => {
    if (taskbarSettings.position === 'top') {
      return `top-11 ${
        taskbarSettings.alignment === 'start' ? 'left-3' : 'left-1/2 -translate-x-1/2'
      }`;
    }
    if (taskbarSettings.position === 'left') {
      return `left-3 ${
        taskbarSettings.alignment === 'start' ? 'top-12' : 'top-1/2 -translate-y-1/2'
      }`;
    }
    if (taskbarSettings.position === 'right') {
      return `right-3 ${
        taskbarSettings.alignment === 'start' ? 'top-12' : 'top-1/2 -translate-y-1/2'
      }`;
    }
    return `bottom-3 ${
      taskbarSettings.alignment === 'start' ? 'left-3' : 'left-1/2 -translate-x-1/2'
    }`;
  })();

  const autoHideTransform =
    taskbarSettings.autoHide && !taskbarHovered && !dashboardOpen
      ? taskbarSettings.position === 'bottom'
        ? 'translate-y-[82%] opacity-60'
        : taskbarSettings.position === 'top'
        ? '-translate-y-[82%] opacity-60'
        : taskbarSettings.position === 'left'
        ? '-translate-x-[82%] opacity-60'
        : 'translate-x-[82%] opacity-60'
      : 'opacity-100';

  const dockApps: {
    id: WindowId;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }[] = [
    { id: 'play-store', label: 'Play Store', shortLabel: 'Store', icon: ShoppingBag, visible: true },
    { id: 'browser', label: 'Browser', shortLabel: 'Browser', icon: Compass, visible: isV11OrNewer },
    { id: 'games', label: 'Games', shortLabel: 'Games', icon: Gamepad2, visible: true },
    { id: 'notes', label: 'Foggy Notes', shortLabel: 'Notes', icon: StickyNote, visible: true },
    { id: 'terminal', label: 'Shell Terminal', shortLabel: 'Shell', icon: Terminal, visible: true },
    { id: 'sketch', label: 'Canvas Sketch', shortLabel: 'Sketch', icon: Palette, visible: true },
    { id: 'music', label: 'Calm Audio', shortLabel: 'Audio', icon: Headphones, visible: true },
    { id: 'calc', label: 'Calculator', shortLabel: 'Calc', icon: Calculator, visible: true },
    { id: 'tiktok', label: 'TikTok', shortLabel: 'TikTok', icon: Video, visible: true },
    { id: 'files', label: 'Files', shortLabel: 'Files', icon: FolderOpen, visible: true },
    { id: 'installer', label: 'ISO Setup', shortLabel: 'ISO', icon: Disc3, visible: true },
    { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: SlidersHorizontal, visible: true },
    { id: 'news', label: 'News', shortLabel: 'News', icon: Newspaper, visible: taskbarSettings.showNews },
    {
      id: 'google-news',
      label: 'Google News',
      shortLabel: 'G News',
      icon: Globe,
      visible: taskbarSettings.showGoogleNews,
    },
    { id: 'about', label: 'About', shortLabel: 'About', icon: Info, visible: true },
  ];

  const filteredDashboardApps = dockApps.filter(
    (app) =>
      (app.id !== 'browser' || isV11OrNewer) &&
      app.label.toLowerCase().includes(dashboardSearch.trim().toLowerCase())
  );

  const installedStoreApps = STORE_APPS.filter(
    (app) =>
      installedAppIds.includes(app.id) &&
      (app.id !== 'browser' || isV11OrNewer) &&
      app.name.toLowerCase().includes(dashboardSearch.trim().toLowerCase())
  );

  // Calendar grid for the top-right clock popover
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayDate = now.getDate();
  const calendarCells = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const fileIcon = (kind: IsoVirtualFile['kind']) => {
    if (kind === 'config') return <FileJson className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />;
    if (kind === 'script') return <FileCode2 className="h-4 w-4 text-blue-500 shrink-0" aria-hidden="true" />;
    return <FileText className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />;
  };

  return (
    <div
      ref={desktopRef}
      onClick={() => {
        if (contextMenu) setContextMenu(null);
      }}
      onContextMenu={(e) => {
        const targetEl = e.target as HTMLElement;
        if (targetEl.closest('input, textarea, pre, code')) return;
        e.preventDefault();
        const rect = desktopRef.current?.getBoundingClientRect();
        if (!rect) return;
        const x = Math.min(Math.max(12, e.clientX - rect.left), Math.max(12, rect.width - 220));
        const y = Math.min(Math.max(44, e.clientY - rect.top), Math.max(44, rect.height - 290));
        setClockOpen(false);
        setWifiOpen(false);
        setControlsOpen(false);
        setContextMenu({ x, y });
      }}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen overflow-hidden select-none bg-slate-200 dark:bg-slate-950'
          : 'relative h-[590px] sm:h-[640px] w-full overflow-hidden rounded-2xl border border-slate-300/80 dark:border-slate-800 shadow-2xl shadow-slate-900/10 dark:shadow-black/45 select-none bg-slate-200 dark:bg-slate-950'
      }
    >
      {/* Wallpaper Backdrop */}
      <img
        src={
          wallpaperId === 'custom' && customWallpaper
            ? customWallpaper
            : wallpaperId === 'aurora'
            ? ASSETS.wallpaperAurora
            : wallpaperId === 'sunrise'
            ? ASSETS.wallpaperSunrise
            : wallpaperId === 'dark'
            ? ASSETS.wallpaperDark
            : wallpaperId === 'light'
            ? ASSETS.wallpaperLight
            : theme === 'dark'
            ? ASSETS.wallpaperDark
            : ASSETS.wallpaperLight
        }
        alt="Foggy Book OS desktop wallpaper"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
      />
      <div
        className={`pointer-events-none absolute inset-0 ${
          theme === 'dark' ? 'bg-slate-950/15' : 'bg-white/5'
        }`}
      />
      {nightLight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[65] bg-amber-500/14 mix-blend-multiply transition-opacity duration-200"
        />
      )}
      {brightness < 100 && (
        <div
          aria-hidden="true"
          style={{ opacity: (100 - brightness) / 100 }}
          className="pointer-events-none absolute inset-0 z-[66] bg-black transition-opacity duration-150"
        />
      )}

      {isBooting && !isPoweredOff && (
        <BootScreen
          title={bootMessage?.title}
          subtitle={bootMessage?.subtitle}
          onComplete={() => {
            setIsBooting(false);
            if (bootMessage) {
              setBootMessage(null);
              if (lastUpdateSummary) {
                setLaunchedNotice(lastUpdateSummary);
                window.setTimeout(() => setLaunchedNotice(null), 4500);
              }
            }
          }}
        />
      )}
      {isRestartingUpdate && !isBooting && !isPoweredOff && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#06090F] text-white select-none"
        >
          <RefreshCw className="h-8 w-8 animate-spin text-blue-400" aria-hidden="true" />
          <div className="mt-4 font-display text-lg font-semibold">
            Restarting system to FOGI OS {isRestartingUpdate}...
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Keeping all user data, apps &amp; settings intact
          </div>
        </div>
      )}
      {isPoweredOff && (
        <PowerOffScreen
          onPowerOn={() => {
            setIsPoweredOff(false);
            setIsBooting(true);
            setDashboardOpen(true);
          }}
        />
      )}

      {/* macOS-style Top Menu Bar with Hamburger Home Button (left) + Time & Dark Mode (top right) */}
      <div className="absolute inset-x-0 top-0 z-[35] flex h-9 items-center justify-between gap-2 border-b border-black/10 dark:border-white/10 bg-white/75 dark:bg-[#0D111A]/80 px-3 backdrop-blur-xl text-slate-900 dark:text-slate-100">
        <div className="flex flex-1 items-center gap-2 min-w-0">
          {/* Hamburger Home Button requested by user */}
          <button
            type="button"
            onClick={() => {
              setClockOpen(false);
              setWifiOpen(false);
              setDashboardOpen((v) => !v);
            }}
            aria-label="Open FOGI OS Home Dashboard"
            aria-expanded={dashboardOpen}
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              dashboardOpen
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'hover:bg-black/10 dark:hover:bg-white/10'
            }`}
          >
            <Menu className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-display">FOGI OS</span>
          </button>

          <button
            type="button"
            onClick={() => openWindow('about')}
            title="About FOGI OS & Version"
            className="hidden sm:inline font-mono text-[11px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            v{installedOsVersion}
          </button>

          {!isV11OrNewer && (
            <button
              type="button"
              onClick={() => {
                setDeclinedUpdateVersion(null);
                setPendingUpdateVersion(CURRENT_OS_VERSION);
              }}
              className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              Update to {CURRENT_OS_VERSION}
            </button>
          )}

          <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-slate-300 truncate max-w-[160px]">
            {activeWindow ? activeWindow.title : 'Desktop'}
          </span>
        </div>

        {/* Right menu controls: Spotlight, Quick Controls, Theme, Fullscreen, Wi-Fi & Clock */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setDashboardOpen(false);
              setClockOpen(false);
              setWifiOpen(false);
              setControlsOpen(false);
              setSpotlightOpen(true);
              window.setTimeout(() => spotlightInputRef.current?.focus(), 20);
            }}
            aria-label="Open Spotlight Search (Ctrl+K)"
            title="Spotlight Search (Ctrl+K)"
            className="inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline font-mono text-[10px] text-slate-500 dark:text-slate-400">
              Ctrl+K
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDashboardOpen(false);
              setClockOpen(false);
              setWifiOpen(false);
              setSpotlightOpen(false);
              setControlsOpen((v) => !v);
            }}
            aria-expanded={controlsOpen}
            aria-label="Quick Control Center"
            title="Control Center (Night Light & Brightness)"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? 'Exit full screen desktop' : 'Open full screen desktop'}
            title={isFullscreen ? 'Exit full screen (Esc)' : 'Full screen desktop'}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {isV11OrNewer && (
            <button
              type="button"
              onClick={() => {
                setDashboardOpen(false);
                setClockOpen(false);
                setControlsOpen(false);
                setWifiOpen((v) => !v);
              }}
              aria-expanded={wifiOpen}
              title="Connect to Wi-Fi & Network Settings"
              aria-label="Connect to Wi-Fi"
              className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                wifiOpen
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : isOnline && wifiEnabled
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400'
              }`}
            >
              {isOnline && wifiEnabled ? (
                <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="text-[11px] max-w-[110px] truncate">
                {isOnline && wifiEnabled ? wifiConnectedSsid : 'Connect Wi-Fi'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setDashboardOpen(false);
              setWifiOpen(false);
              setControlsOpen(false);
              setClockOpen((v) => !v);
            }}
            aria-expanded={clockOpen}
            className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] font-medium tabular-nums hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="hidden sm:inline font-sans">{dateShort}</span>
            <span>{timeString}</span>
          </button>
        </div>
      </div>

      {/* Quick Control Center Popover */}
      {controlsOpen && (
        <div
          className="absolute right-3 top-11 z-[46] w-72 rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#131823]/95 p-3.5 shadow-2xl backdrop-blur-xl text-slate-900 dark:text-slate-100 space-y-3"
          role="dialog"
          aria-label="Quick Control Center"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 dark:border-slate-800">
            <span className="font-display text-xs font-semibold">Control Center</span>
            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
              FOGI OS {installedOsVersion}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNightLight((v) => !v)}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                nightLight
                  ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <SunMedium className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Night Light</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600 dark:text-slate-300">Display Brightness</span>
              <span className="font-mono text-slate-500 dark:text-slate-400">{brightness}%</span>
            </div>
            <input
              type="range"
              min={55}
              max={100}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              aria-label="Display Brightness"
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => openWindow('settings')}
              className="text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
            >
              Wallpaper &amp; Taskbar
            </button>
            <button
              type="button"
              onClick={() => openIsoFileDoc('BUILD_OS_DOC.TXT')}
              className="text-[11px] font-medium text-emerald-600 hover:underline dark:text-emerald-400 cursor-pointer"
            >
              BUILD_OS_DOC.TXT
            </button>
          </div>
        </div>
      )}

      {/* Spotlight Quick Launcher (Ctrl+K) */}
      {spotlightOpen && (
        <div
          className="absolute inset-0 z-[60] flex items-start justify-center bg-slate-950/45 pt-16 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Spotlight Launcher"
          onClick={() => setSpotlightOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#131823]/95 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-200/80 px-3.5 py-2.5 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                ref={spotlightInputRef}
                type="search"
                value={spotlightQuery}
                onChange={(e) => setSpotlightQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSpotlightOpen(false);
                }}
                placeholder="Search apps, BUILD_OS.SH, BUILD_OS_DOC.TXT, commands..."
                className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setSpotlightOpen(false)}
                className="rounded px-1.5 py-0.5 font-mono text-[10px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="fogi-scroll max-h-72 overflow-y-auto p-2 space-y-1">
              {[
                ...dockApps
                  .filter((a) => a.id !== 'browser' || isV11OrNewer)
                  .map((a) => ({
                    key: `win-${a.id}`,
                    label: a.label,
                    sub: 'Open built-in OS app',
                    onRun: () => openWindow(a.id),
                  })),
                {
                  key: 'doc-build-txt',
                  label: 'Read BUILD_OS_DOC.TXT',
                  sub: 'Full 64-bit OS build documentation in ISO',
                  onRun: () => openIsoFileDoc('BUILD_OS_DOC.TXT'),
                },
                {
                  key: 'dl-build-sh',
                  label: 'Download BUILD_OS.SH',
                  sub: 'Ubuntu / Debian / WSL2 real OS builder script',
                  onRun: () => {
                    downloadVirtualFile('BUILD_OS.SH');
                    setSpotlightOpen(false);
                  },
                },
                {
                  key: 'act-nightlight',
                  label: nightLight ? 'Turn Off Night Light' : 'Turn On Night Light',
                  sub: 'Warm display color filter',
                  onRun: () => {
                    setNightLight((v) => !v);
                    setSpotlightOpen(false);
                  },
                },
                {
                  key: 'act-iso',
                  label: `Download ${isoFilename}`,
                  sub: 'Bootable FOGI OS 1.3.1 Main ISO',
                  onRun: () => {
                    onDownloadIso(edition);
                    setSpotlightOpen(false);
                  },
                },
              ]
                .filter((item) => {
                  const q = spotlightQuery.trim().toLowerCase();
                  return !q || item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q);
                })
                .slice(0, 10)
                .map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onRun}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {item.sub}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 shrink-0">
                      Open
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Right-Click Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="absolute z-[55] w-52 rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#131823]/95 p-1.5 shadow-2xl backdrop-blur-xl text-xs text-slate-800 dark:text-slate-100"
          role="menu"
        >
          {[
            { label: 'New Foggy Note', onClick: () => openWindow('notes') },
            { label: 'Open Shell Terminal', onClick: () => openWindow('terminal') },
            { label: 'Canvas Sketch Studio', onClick: () => openWindow('sketch') },
            { label: 'Calm Audio & Focus', onClick: () => openWindow('music') },
            { label: 'Google Play / Store', onClick: () => openWindow('play-store') },
            { label: 'Customize Wallpaper', onClick: () => openWindow('settings') },
            { label: 'Read BUILD_OS_DOC.TXT', onClick: () => openIsoFileDoc('BUILD_OS_DOC.TXT') },
            {
              label: 'Download BUILD_OS.SH',
              onClick: () => {
                downloadVirtualFile('BUILD_OS.SH');
                setContextMenu(null);
              },
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={item.onClick}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Wi-Fi Manager Popover (FOGI OS 1.1+ only) */}
      {isV11OrNewer && wifiOpen && (
        <div
          className="fogi-scroll absolute right-3 top-11 z-[45] max-h-[calc(100%-64px)] w-[min(324px,calc(100%-24px))] overflow-y-auto rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#131823]/95 p-3.5 shadow-2xl backdrop-blur-xl text-slate-900 dark:text-slate-100 space-y-3"
          role="dialog"
          aria-label="Wi-Fi and Network Settings"
        >
          <div className="flex items-center justify-between gap-2.5 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
            <div className="flex flex-1 items-center gap-2 min-w-0">
              {isOnline && wifiEnabled ? (
                <Wifi className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <WifiOff className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  Wi-Fi (FOGI OS {installedOsVersion})
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {!isOnline
                    ? 'Device offline'
                    : wifiEnabled
                    ? `${wifiBridgeLive ? 'Live Hardware · ' : ''}${wifiConnectedSsid}`
                    : 'Wi-Fi turned off'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isV13OrNewer && wifiEnabled && (
                <button
                  type="button"
                  disabled={wifiBridgeBusy}
                  onClick={() => void handleScanNearbyWifi()}
                  title="Scan nearby Wi-Fi networks"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${wifiBridgeBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Scan</span>
                </button>
              )}
              <button
                type="button"
                disabled={wifiBridgeBusy}
                onClick={() => void handleToggleWifiRadio()}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                  wifiEnabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {wifiEnabled ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          {wifiEnabled && (
            <>
              <div className="space-y-1">
                {(isV13OrNewer
                  ? wifiNearbyNetworks
                  : [
                      { ssid: 'Host Wi-Fi', signal: 96, security: 'Open' },
                      { ssid: 'Home-5G', signal: 88, security: 'WPA2' },
                      { ssid: 'Office-Guest', signal: 65, security: 'WPA2' },
                    ]
                ).map((net) => {
                  const active = wifiConnectedSsid === net.ssid;
                  const selected = wifiCustomSsid === net.ssid && !active;
                  const isOpenNet = net.security === 'Open' || net.ssid === 'Host Wi-Fi';
                  return (
                    <button
                      key={net.ssid}
                      type="button"
                      disabled={wifiBridgeBusy}
                      onClick={() => {
                        setWifiFormError(null);
                        setWifiNotice(null);
                        setWifiShowHiddenInput(false);
                        if (isOpenNet) {
                          void handleJoinWifiNetwork(net.ssid, '', net.security);
                        } else {
                          setWifiCustomSsid(net.ssid);
                          window.setTimeout(() => wifiPasswordInputRef.current?.focus(), 0);
                        }
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : selected
                          ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <span className="flex flex-1 items-center gap-2 min-w-0">
                        <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate font-medium">{net.ssid}</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {isV13OrNewer && (
                          <span className="font-mono text-[10px] tabular-nums text-slate-400">
                            {net.signal}%
                          </span>
                        )}
                        {active ? (
                          <>
                            <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                              Connected
                            </span>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          </>
                        ) : selected ? (
                          <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400">
                            Enter key
                          </span>
                        ) : !isOpenNet ? (
                          <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        ) : (
                          <span className="text-[10px] text-slate-400">Open</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(!isV13OrNewer || wifiCustomSsid || wifiShowHiddenInput) ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const picked = wifiNearbyNetworks.find((n) => n.ssid === wifiCustomSsid.trim());
                    void handleJoinWifiNetwork(
                      wifiCustomSsid,
                      wifiPassword,
                      picked ? picked.security : 'WPA2'
                    );
                  }}
                  className="space-y-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    <span>
                      {wifiCustomSsid && !wifiShowHiddenInput
                        ? `Password for ${wifiCustomSsid}`
                        : 'Join network with password'}
                    </span>
                    {isV13OrNewer && (
                      <button
                        type="button"
                        onClick={() => {
                          setWifiCustomSsid('');
                          setWifiPassword('');
                          setWifiShowHiddenInput(false);
                          setWifiFormError(null);
                        }}
                        className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                  {(!isV13OrNewer || wifiShowHiddenInput) && (
                    <input
                      type="text"
                      value={wifiCustomSsid}
                      onChange={(e) => {
                        setWifiCustomSsid(e.target.value);
                        setWifiFormError(null);
                        setWifiNotice(null);
                      }}
                      placeholder="Network name (SSID)"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  )}
                  <div className="relative">
                    <input
                      ref={wifiPasswordInputRef}
                      type={wifiShowPassword ? 'text' : 'password'}
                      value={wifiPassword}
                      onChange={(e) => {
                        setWifiPassword(e.target.value);
                        setWifiFormError(null);
                        setWifiNotice(null);
                      }}
                      placeholder="Wi-Fi password"
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setWifiShowPassword((v) => !v)}
                      aria-label={wifiShowPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {wifiShowPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={wifiBridgeBusy}
                    className="w-full rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer"
                  >
                    {wifiBridgeBusy ? 'Connecting...' : 'Connect'}
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setWifiCustomSsid('');
                    setWifiPassword('');
                    setWifiShowHiddenInput(true);
                  }}
                  className="w-full rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-center text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  + Join Other / Hidden Wi-Fi
                </button>
              )}

              {wifiFormError && (
                <p className="text-[11px] leading-snug text-rose-600 dark:text-rose-400">{wifiFormError}</p>
              )}
              {!wifiFormError && wifiNotice && (
                <p className="text-[11px] leading-snug text-emerald-600 dark:text-emerald-400">{wifiNotice}</p>
              )}
            </>
          )}

          <div className="space-y-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
            {isV13OrNewer && wifiBridgeLive ? (
              <p className="text-[11px] leading-relaxed text-emerald-700 dark:text-emerald-400">
                Real Linux Wi-Fi hardware active via <span className="font-mono">fogi-wifi-bridge</span>.
              </p>
            ) : (
              <div className="space-y-1.5">
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {isV13OrNewer
                    ? 'In Full 64-bit ISO, this menu connects to real nearby Wi-Fi automatically. Build in 1 step with '
                    : 'On the full Linux ISO, run '}
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {isV13OrNewer ? 'sh BUILD_OS.SH --build' : 'connect-wifi'}
                  </span>.
                </p>
                {isV13OrNewer && (
                  <button
                    type="button"
                    onClick={() => downloadVirtualFile('BUILD_OS.SH')}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>Download BUILD_OS.SH (Full Wi-Fi ISO)</span>
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => openWindow('browser')}
              className="w-full rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
            >
              Open Mist Browser
            </button>
          </div>
        </div>
      )}

      {/* Desktop Shortcut Icons (top-left, Windows/macOS combined feel) */}
      <div className="absolute left-4 top-14 z-0 grid grid-cols-1 gap-3 w-20">
        {[
          { label: isoFilename.replace('.iso', ''), sub: '.iso', icon: Disc3, onClick: () => openWindow('installer') },
          ...(isV11OrNewer
            ? [
                {
                  label: 'Connect Wi-Fi',
                  sub: '',
                  icon: Wifi,
                  onClick: () => {
                    setDashboardOpen(false);
                    setClockOpen(false);
                    setControlsOpen(false);
                    setWifiOpen(true);
                  },
                },
              ]
            : []),
          { label: 'Games', sub: '', icon: Gamepad2, onClick: () => openWindow('games') },
          { label: 'Files', sub: '', icon: FolderOpen, onClick: () => openWindow('files') },
          { label: 'Settings', sub: '', icon: SlidersHorizontal, onClick: () => openWindow('settings') },
          { label: 'News', sub: '', icon: Newspaper, onClick: () => openWindow('news') },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="group flex flex-col items-center gap-1 rounded-lg p-1.5 text-center hover:bg-white/25 dark:hover:bg-black/30 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/50 dark:border-white/15 bg-white/70 dark:bg-slate-900/65 text-slate-900 dark:text-slate-100 shadow-sm backdrop-blur-md group-hover:scale-105 transition-transform">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="max-w-full truncate rounded bg-black/35 px-1.5 py-0.5 text-[10px] font-medium text-white">
                {item.label}{item.sub}
              </span>
            </button>
          );
        })}
      </div>

      {/* Top-Right Clock & Calendar Popover */}
      {clockOpen && (
        <div
          className="absolute right-3 top-11 z-[45] w-64 rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-white/92 dark:bg-[#131823]/94 p-4 shadow-2xl backdrop-blur-xl text-slate-900 dark:text-slate-100"
          role="dialog"
          aria-label="Clock and Calendar"
        >
          <div className="flex items-start justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums leading-none">
                {secondsString}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{dateLong}</div>
            </div>
            <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-slate-400">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 text-center font-mono text-[11px] tabular-nums">
            {calendarCells.map((day, idx) =>
              day === null ? (
                <div key={`empty-${idx}`} />
              ) : (
                <div
                  key={day}
                  className={`flex h-7 items-center justify-center rounded-md ${
                    day === todayDate
                      ? 'bg-blue-600 font-semibold text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {day}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Tall Full-Height Startup Menu with App Library & Power Off at Top Left */}
      {dashboardOpen && (
        <aside
          className="absolute left-2.5 top-10 bottom-[62px] z-[45] flex w-[min(340px,calc(100%-20px))] flex-col overflow-hidden rounded-2xl border border-slate-200/85 dark:border-slate-700/80 bg-white/90 dark:bg-[#111622]/92 shadow-2xl backdrop-blur-2xl text-slate-900 dark:text-slate-100"
          role="dialog"
          aria-label="FOGI OS Startup Menu"
        >
          {/* Top Bar: Power Off button strictly at TOP LEFT as requested */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/75 px-3.5 py-2.5 dark:border-slate-800/90">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDashboardOpen(false);
                  setIsPoweredOff(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-400 dark:hover:bg-rose-900/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Power className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Power Off</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDashboardOpen(false);
                  setIsBooting(true);
                }}
                title="Restart FOGI OS"
                aria-label="Restart FOGI OS"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDashboardOpen(false)}
              aria-label="Close Startup Menu"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Search input */}
          <div className="shrink-0 px-3.5 pt-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={dashboardSearch}
                onChange={(e) => setDashboardSearch(e.target.value)}
                placeholder="Search app library..."
                className="w-full rounded-lg border border-slate-200/90 bg-slate-50/90 py-1.5 pl-8 pr-3 text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700/80 dark:bg-slate-900/75 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Scrollable Tall App Library */}
          <div className="fogi-scroll flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  System Apps
                </span>
                <button
                  type="button"
                  onClick={() => openWindow('play-store')}
                  className="text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  Open Play Store
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {filteredDashboardApps.map((app) => {
                  const Icon = app.icon;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => openWindow(app.id)}
                      className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-center hover:bg-slate-100/90 dark:hover:bg-slate-800/80 transition-colors cursor-pointer min-w-0"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-800 dark:bg-slate-800/90 dark:text-slate-100">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span className="w-full text-[11px] font-normal text-slate-700 dark:text-slate-200 truncate">
                        {app.label}
                      </span>
                    </button>
                  );
                })}
                {isV11OrNewer &&
                  'wi-fi network'.includes(dashboardSearch.trim().toLowerCase()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDashboardOpen(false);
                        setClockOpen(false);
                        setWifiOpen(true);
                      }}
                      className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-center hover:bg-slate-100/90 dark:hover:bg-slate-800/80 transition-colors cursor-pointer min-w-0"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Wifi className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span className="w-full text-[11px] font-normal text-slate-700 dark:text-slate-200 truncate">
                        Wi-Fi
                      </span>
                    </button>
                  )}
              </div>
            </div>

            <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Installed Library ({installedStoreApps.length})
                </span>
              </div>
              {installedStoreApps.length === 0 ? (
                <div className="rounded-xl bg-slate-50 px-3 py-4 text-center text-[11px] text-slate-500 dark:bg-slate-900/50 dark:text-slate-400">
                  No installed apps match. Browse the Play Store to add more.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {installedStoreApps.map((app) => {
                    const tileContent = (
                      <>
                        <div
                          style={{ backgroundColor: app.accent }}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
                        >
                          {renderStoreIcon(app.icon, 'h-4 w-4')}
                        </div>
                        <span className="text-[11px] font-normal text-slate-700 dark:text-slate-200 truncate max-w-full">
                          {app.name}
                        </span>
                      </>
                    );
                    const tileClass =
                      'flex flex-col items-center gap-1.5 rounded-xl p-2 text-center hover:bg-slate-100/90 dark:hover:bg-slate-800/80 transition-colors cursor-pointer';
                    if (app.externalUrl && !app.launchWindow) {
                      return (
                        <a
                          key={app.id}
                          href={app.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={tileClass}
                        >
                          {tileContent}
                        </a>
                      );
                    }
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          if (app.launchWindow) {
                            openWindow(app.launchWindow);
                          } else {
                            setLaunchedNotice(`${app.name} is ready in your library.`);
                            window.setTimeout(() => setLaunchedNotice(null), 2600);
                          }
                        }}
                        className={tileClass}
                      >
                        {tileContent}
                      </button>
                    );
                  })}
                </div>
              )}
              {launchedNotice && (
                <div className="mt-2 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                  {launchedNotice}
                </div>
              )}
            </div>
          </div>

          {/* Quiet Footer Controls inside Startup Menu */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200/75 px-3.5 py-2.5 dark:border-slate-800/90">
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 px-2.5 py-1.5 text-xs font-normal hover:bg-slate-100 dark:border-slate-700/80 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setDashboardOpen(false);
                onDownloadIso(edition);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Get ISO</span>
            </button>
          </div>
        </aside>
      )}

      {/* Draggable Desktop Windows */}
      <OsWindowFrame
        win={windows.installer}
        isActive={activeWindow?.id === 'installer'}
        onFocus={() => focusWindow('installer')}
        onClose={() => closeWindow('installer')}
        onMinimize={() => minimizeWindow('installer')}
        onToggleMaximize={() => toggleMaximizeWindow('installer')}
        onMove={(x, y) => moveWindow('installer', x, y)}
        onResize={(rect) => resizeWindow('installer', rect)}
        boundsRef={desktopRef}
      >
        <div className="space-y-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-blue-600">
              <Disc3 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Foggy Book OS (FOGI OS) {installedOsVersion}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {isoFilename} · {formatBytes(isoSizeBytes)} · VESA HD 32-bit
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Boots into a 32-bit Truecolor HD VESA desktop with Foggy Notes, Calculator, Shell Terminal, Calm Audio, Canvas Sketch, Spotlight Search (Ctrl+K), Play Store (29 apps), plus <span className="font-mono">BUILD_OS.SH</span> and <span className="font-mono">BUILD_OS_DOC.TXT</span> bundled inside the disc.
          </p>

          <div className="grid grid-cols-2 gap-2.5 text-xs border-y border-slate-200/80 py-3 dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Included files</span>
              <div className="mt-0.5 font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {isoFiles.length} items
              </div>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Current theme</span>
              <div className="mt-0.5 font-medium capitalize text-slate-900 dark:text-slate-100">
                {theme} mode
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onDownloadIso(edition)}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download {isoFilename}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadVirtualFile('BUILD_OS.SH')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>BUILD_OS.SH</span>
            </button>
            <button
              type="button"
              onClick={() => openIsoFileDoc('BUILD_OS_DOC.TXT')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>BUILD_OS_DOC.TXT</span>
            </button>
            <button
              type="button"
              onClick={() => openWindow('files')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Inspect Files</span>
            </button>
          </div>
        </div>
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.files}
        isActive={activeWindow?.id === 'files'}
        onFocus={() => focusWindow('files')}
        onClose={() => closeWindow('files')}
        onMinimize={() => minimizeWindow('files')}
        onToggleMaximize={() => toggleMaximizeWindow('files')}
        onMove={(x, y) => moveWindow('files', x, y)}
        onResize={(rect) => resizeWindow('files', rect)}
        boundsRef={desktopRef}
      >
        <div className="grid h-full min-h-[340px] grid-cols-1 sm:grid-cols-[200px_1fr]">
          <div className="border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-slate-800 p-2.5 space-y-0.5 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Volume: FOGI_OS_1_3_1
            </div>
            {isoFiles.map((file) => {
              const active = activeFile?.name === file.name;
              return (
                <button
                  key={file.name}
                  type="button"
                  onClick={() => setSelectedFileName(file.name)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {active ? (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-white" aria-hidden="true" />
                  ) : (
                    fileIcon(file.kind)
                  )}
                  <span className="font-mono text-[11px] truncate">{file.name}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col p-4 overflow-hidden">
            {activeFile && (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {activeFile.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeFile.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeFile.name !== 'FOGIBOOT.BIN' && (
                      <button
                        type="button"
                        onClick={() => downloadVirtualFile(activeFile.name)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDownloadIso(edition)}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-700 dark:bg-blue-600 dark:hover:bg-blue-500 shrink-0 cursor-pointer"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>ISO</span>
                    </button>
                  </div>
                </div>
                <pre className="fogi-scroll mt-3 flex-1 overflow-auto rounded-lg bg-slate-100/90 p-3 font-mono text-[11px] leading-relaxed text-slate-800 dark:bg-slate-950/80 dark:text-slate-200 whitespace-pre-wrap">
                  {activeFile.content}
                </pre>
              </>
            )}
          </div>
        </div>
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.settings}
        isActive={activeWindow?.id === 'settings'}
        onFocus={() => focusWindow('settings')}
        onClose={() => closeWindow('settings')}
        onMinimize={() => minimizeWindow('settings')}
        onToggleMaximize={() => toggleMaximizeWindow('settings')}
        onMove={(x, y) => moveWindow('settings', x, y)}
        onResize={(rect) => resizeWindow('settings', rect)}
        boundsRef={desktopRef}
      >
        <TaskbarCustomizer
          settings={taskbarSettings}
          theme={theme}
          wallpaperId={wallpaperId}
          customWallpaper={customWallpaper}
          onSelectWallpaper={setWallpaperId}
          onUploadWallpaper={(dataUrl) => {
            setCustomWallpaper(dataUrl);
            setWallpaperId('custom');
          }}
          onChange={onChangeTaskbar}
          onToggleTheme={onToggleTheme}
          onReset={() => {
            setWallpaperId('auto');
            onResetTaskbar();
          }}
          onExportCustomIso={() => onDownloadIso('custom')}
        />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.news}
        isActive={activeWindow?.id === 'news'}
        onFocus={() => focusWindow('news')}
        onClose={() => closeWindow('news')}
        onMinimize={() => minimizeWindow('news')}
        onToggleMaximize={() => toggleMaximizeWindow('news')}
        onMove={(x, y) => moveWindow('news', x, y)}
        onResize={(rect) => resizeWindow('news', rect)}
        boundsRef={desktopRef}
      >
        <NewsWindowContent
          savedIds={savedNewsIds}
          onToggleSave={onToggleSaveNews}
          onOpenGoogleNews={() => openWindow('google-news')}
        />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows['google-news']}
        isActive={activeWindow?.id === 'google-news'}
        onFocus={() => focusWindow('google-news')}
        onClose={() => closeWindow('google-news')}
        onMinimize={() => minimizeWindow('google-news')}
        onToggleMaximize={() => toggleMaximizeWindow('google-news')}
        onMove={(x, y) => moveWindow('google-news', x, y)}
        onResize={(rect) => resizeWindow('google-news', rect)}
        boundsRef={desktopRef}
      >
        <GoogleNewsWindowContent />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.about}
        isActive={activeWindow?.id === 'about'}
        onFocus={() => focusWindow('about')}
        onClose={() => closeWindow('about')}
        onMinimize={() => minimizeWindow('about')}
        onToggleMaximize={() => toggleMaximizeWindow('about')}
        onMove={(x, y) => moveWindow('about', x, y)}
        onResize={(rect) => resizeWindow('about', rect)}
        boundsRef={desktopRef}
      >
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Foggy Book OS
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                FOGI OS {installedOsVersion} · Hybrid Desktop &amp; Real Linux ISO Recipe
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
              v{installedOsVersion}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Designed around a simple premise: borrow the serene visual craft of macOS—global top menu bar, crisp glass layers, clean typography—and unite it with the everyday flexibility of Windows, featuring a customizable floating taskbar, safe non-destructive OS updates, and integrated tools.
          </p>

          {/* Safe OS Version Updater */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 p-3.5 dark:border-slate-800 dark:bg-slate-900/60 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <RefreshCw className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>OS System Update (Keeps Data &amp; Settings)</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['1.0', '1.0.13', '1.1', '1.2', '1.3.0'] as const).map((olderVer) => (
                  <button
                    key={olderVer}
                    type="button"
                    onClick={() => {
                      setDeclinedUpdateVersion(null);
                      setInstalledOsVersion(olderVer);
                      setWifiOpen(false);
                      closeWindow('browser');
                      setPendingUpdateVersion(CURRENT_OS_VERSION);
                    }}
                    className="text-[11px] font-medium text-amber-700 hover:underline dark:text-amber-400 cursor-pointer"
                  >
                    Test {olderVer}
                  </button>
                ))}
                {compareOsVersions(installedOsVersion, CURRENT_OS_VERSION) !== 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeclinedUpdateVersion(null);
                      setInstalledOsVersion(CURRENT_OS_VERSION);
                      setPendingUpdateVersion(null);
                    }}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Reset to {CURRENT_OS_VERSION}
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] text-slate-600 dark:text-slate-400" htmlFor="fogi-target-ver">
                Target version:
              </label>
              <input
                id="fogi-target-ver"
                type="text"
                value={targetTestVersion}
                onChange={(e) => setTargetTestVersion(e.target.value)}
                placeholder={CURRENT_OS_VERSION}
                className="w-24 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = targetTestVersion.trim().replace(/^v/i, '') || CURRENT_OS_VERSION;
                  setPendingUpdateVersion(clean);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Trigger Update Prompt (FOGI OS {targetTestVersion.trim() || CURRENT_OS_VERSION})</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Mist Browser &amp; Wi-Fi Manager unlock only on <strong>FOGI OS 1.1+</strong>. On the real Linux OS, run <span className="font-mono">fogi-update</span>.
            </p>
            {lastUpdateSummary && (
              <div className="flex items-start gap-2 rounded-lg bg-emerald-50 px-2.5 py-2 text-[11px] text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{lastUpdateSummary}</span>
              </div>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-3 text-xs dark:border-slate-800">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Disc Format</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">ISO-9660 Level 1</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Installed OS</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">FOGI OS {installedOsVersion}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Home Launcher</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">Hamburger Button</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Theme</dt>
              <dd className="font-medium capitalize text-slate-900 dark:text-slate-100">{theme} Mode</dd>
            </div>
          </dl>
        </div>
      </OsWindowFrame>

      <OsWindowFrame
        win={windows['play-store']}
        isActive={activeWindow?.id === 'play-store'}
        onFocus={() => focusWindow('play-store')}
        onClose={() => closeWindow('play-store')}
        onMinimize={() => minimizeWindow('play-store')}
        onToggleMaximize={() => toggleMaximizeWindow('play-store')}
        onMove={(x, y) => moveWindow('play-store', x, y)}
        onResize={(rect) => resizeWindow('play-store', rect)}
        boundsRef={desktopRef}
      >
        <PlayStorePanel
          installedIds={installedAppIds}
          supportsV11={isV11OrNewer}
          onRequestUpdate11={() => setPendingUpdateVersion(CURRENT_OS_VERSION)}
          onInstall={(id) => setInstalledAppIds((prev) => (prev.includes(id) ? prev : [...prev, id]))}
          onUninstall={(id) => setInstalledAppIds((prev) => prev.filter((x) => x !== id))}
          onOpenAppLibrary={() => setDashboardOpen(true)}
          onLaunchWindow={(winId) => openWindow(winId)}
        />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.games}
        isActive={activeWindow?.id === 'games'}
        onFocus={() => focusWindow('games')}
        onClose={() => closeWindow('games')}
        onMinimize={() => minimizeWindow('games')}
        onToggleMaximize={() => toggleMaximizeWindow('games')}
        onMove={(x, y) => moveWindow('games', x, y)}
        onResize={(rect) => resizeWindow('games', rect)}
        boundsRef={desktopRef}
      >
        <GamesPanel />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.tiktok}
        isActive={activeWindow?.id === 'tiktok'}
        onFocus={() => focusWindow('tiktok')}
        onClose={() => closeWindow('tiktok')}
        onMinimize={() => minimizeWindow('tiktok')}
        onToggleMaximize={() => toggleMaximizeWindow('tiktok')}
        onMove={(x, y) => moveWindow('tiktok', x, y)}
        onResize={(rect) => resizeWindow('tiktok', rect)}
        boundsRef={desktopRef}
      >
        <TikTokPanel />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.browser}
        isActive={activeWindow?.id === 'browser'}
        onFocus={() => focusWindow('browser')}
        onClose={() => closeWindow('browser')}
        onMinimize={() => minimizeWindow('browser')}
        onToggleMaximize={() => toggleMaximizeWindow('browser')}
        onMove={(x, y) => moveWindow('browser', x, y)}
        onResize={(rect) => resizeWindow('browser', rect)}
        boundsRef={desktopRef}
      >
        {isV11OrNewer ? (
          <BrowserPanel
            isConnected={isOnline && wifiEnabled}
            onOpenWifiSettings={() => {
              setClockOpen(false);
              setDashboardOpen(false);
              setWifiOpen(true);
            }}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <Compass className="h-9 w-9 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h4 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
              Mist Browser requires FOGI OS 1.1+
            </h4>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              You are currently running FOGI OS {installedOsVersion}. Update to FOGI OS {CURRENT_OS_VERSION} without removing any data or resetting any setting to unlock Mist Browser and Wi-Fi Manager.
            </p>
            <button
              type="button"
              onClick={() => setPendingUpdateVersion(CURRENT_OS_VERSION)}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              Update to FOGI OS {CURRENT_OS_VERSION}
            </button>
          </div>
        )}
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.notes}
        isActive={activeWindow?.id === 'notes'}
        onFocus={() => focusWindow('notes')}
        onClose={() => closeWindow('notes')}
        onMinimize={() => minimizeWindow('notes')}
        onToggleMaximize={() => toggleMaximizeWindow('notes')}
        onMove={(x, y) => moveWindow('notes', x, y)}
        onResize={(rect) => resizeWindow('notes', rect)}
        boundsRef={desktopRef}
      >
        <NotesPanel />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.calc}
        isActive={activeWindow?.id === 'calc'}
        onFocus={() => focusWindow('calc')}
        onClose={() => closeWindow('calc')}
        onMinimize={() => minimizeWindow('calc')}
        onToggleMaximize={() => toggleMaximizeWindow('calc')}
        onMove={(x, y) => moveWindow('calc', x, y)}
        onResize={(rect) => resizeWindow('calc', rect)}
        boundsRef={desktopRef}
      >
        <CalculatorPanel />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.terminal}
        isActive={activeWindow?.id === 'terminal'}
        onFocus={() => focusWindow('terminal')}
        onClose={() => closeWindow('terminal')}
        onMinimize={() => minimizeWindow('terminal')}
        onToggleMaximize={() => toggleMaximizeWindow('terminal')}
        onMove={(x, y) => moveWindow('terminal', x, y)}
        onResize={(rect) => resizeWindow('terminal', rect)}
        boundsRef={desktopRef}
      >
        <TerminalPanel
          osVersion={installedOsVersion}
          theme={theme}
          wifiConnected={isOnline && wifiEnabled}
          wifiSsid={wifiConnectedSsid}
          isoFilename={isoFilename}
          isoFiles={isoFiles}
          installedAppCount={installedAppIds.length}
          onDownloadFile={downloadVirtualFile}
          onOpenWindow={(id) => openWindow(id)}
          onTriggerUpdate={() => setPendingUpdateVersion(CURRENT_OS_VERSION)}
        />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.music}
        isActive={activeWindow?.id === 'music'}
        onFocus={() => focusWindow('music')}
        onClose={() => closeWindow('music')}
        onMinimize={() => minimizeWindow('music')}
        onToggleMaximize={() => toggleMaximizeWindow('music')}
        onMove={(x, y) => moveWindow('music', x, y)}
        onResize={(rect) => resizeWindow('music', rect)}
        boundsRef={desktopRef}
      >
        <MediaAudioPanel />
      </OsWindowFrame>

      <OsWindowFrame
        win={windows.sketch}
        isActive={activeWindow?.id === 'sketch'}
        onFocus={() => focusWindow('sketch')}
        onClose={() => closeWindow('sketch')}
        onMinimize={() => minimizeWindow('sketch')}
        onToggleMaximize={() => toggleMaximizeWindow('sketch')}
        onMove={(x, y) => moveWindow('sketch', x, y)}
        onResize={(rect) => resizeWindow('sketch', rect)}
        boundsRef={desktopRef}
      >
        <SketchPanel />
      </OsWindowFrame>

      {/* Slim, Refined Floating Taskbar */}
      <nav
        aria-label="FOGI OS floating taskbar"
        onMouseEnter={() => setTaskbarHovered(true)}
        onMouseLeave={() => setTaskbarHovered(false)}
        style={taskbarSurfaceStyle}
        className={`absolute z-[35] flex items-center gap-0.5 border border-white/50 dark:border-white/12 px-1.5 py-1 shadow-xl shadow-slate-900/15 dark:shadow-black/45 transition-all duration-200 max-w-[calc(100%-24px)] overflow-x-auto ${radiusClass} ${taskbarPosClass} ${autoHideTransform} ${
          isVertical ? 'flex-col' : 'flex-row'
        }`}
      >
        {/* Hamburger Home Button on the floating taskbar too */}
        <button
          type="button"
          onClick={() => {
            setClockOpen(false);
            setWifiOpen(false);
            setDashboardOpen((v) => !v);
          }}
          title="Home Dashboard"
          aria-label="Home Dashboard"
          className={`flex items-center gap-2 rounded-xl ${iconPadClass} transition-colors cursor-pointer shrink-0 ${
            dashboardOpen
              ? 'text-white'
              : 'text-slate-800 hover:bg-black/10 dark:text-slate-100 dark:hover:bg-white/10'
          }`}
          style={dashboardOpen ? { backgroundColor: taskbarSettings.accentColor } : undefined}
        >
          <Menu className={iconSizeClass} aria-hidden="true" />
          {!isVertical && taskbarSettings.showLabels && (
            <span className="text-xs font-medium whitespace-nowrap">Home</span>
          )}
        </button>

        <div
          className={`bg-slate-400/35 dark:bg-white/15 shrink-0 ${
            isVertical ? 'my-1 h-px w-6' : 'mx-1 h-6 w-px'
          }`}
          aria-hidden="true"
        />

        {/* Pinned Apps including News & Google News */}
        {dockApps
          .filter((a) => a.visible)
          .map((app) => {
            const Icon = app.icon;
            const win = windows[app.id];
            const isActive = activeWindow?.id === app.id;
            return (
              <button
                key={app.id}
                type="button"
                title={app.label}
                aria-label={app.label}
                onClick={() => {
                  if (win.isOpen && !win.isMinimized && isActive) {
                    minimizeWindow(app.id);
                  } else {
                    openWindow(app.id);
                  }
                }}
                className={`relative flex items-center gap-2 rounded-xl ${iconPadClass} transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'text-white shadow-sm'
                    : 'text-slate-800 hover:bg-black/10 dark:text-slate-100 dark:hover:bg-white/10'
                }`}
                style={isActive ? { backgroundColor: taskbarSettings.accentColor } : undefined}
              >
                <Icon className={iconSizeClass} aria-hidden="true" />
                {!isVertical && taskbarSettings.showLabels && (
                  <span className="text-xs font-medium whitespace-nowrap">{app.shortLabel}</span>
                )}
                {win.isOpen && !isActive && (
                  <span
                    className={`absolute rounded-full ${
                      isVertical
                        ? 'left-0.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2'
                        : 'bottom-0.5 left-1/2 h-1 w-3 -translate-x-1/2'
                    }`}
                    style={{ backgroundColor: taskbarSettings.accentColor }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

        {taskbarSettings.showClockInTaskbar && !isVertical && (
          <>
            <div className="mx-1 h-6 w-px bg-slate-400/35 dark:bg-white/15 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={() => {
                setDashboardOpen(false);
                setWifiOpen(false);
                setClockOpen((v) => !v);
              }}
              className="rounded-lg px-2 py-1 font-mono text-[11px] font-medium tabular-nums text-slate-700 hover:bg-black/10 dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {timeString}
            </button>
          </>
        )}
      </nav>

      {/* Non-Destructive OS Update Prompt Modal (viewport-fixed so older versions never miss it) */}
      {!isBooting && !isRestartingUpdate && !isPoweredOff && pendingUpdateVersion && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fogi-update-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-2xl backdrop-blur-xl dark:border-slate-700/90 dark:bg-[#131823]/95">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                  FOGI OS {installedOsVersion} → FOGI OS {pendingUpdateVersion}
                </div>
                <h3
                  id="fogi-update-title"
                  className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-white"
                >
                  FOGI OS Update Available
                </h3>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              Would you update your OS to <strong>FOGI OS {pendingUpdateVersion}</strong> on your computer?{' '}
              <strong>No data will be removed, no setting will be reset.</strong> Clicking Yes will restart the system only, not your data.
            </p>

            <div className="mt-3 rounded-xl border border-emerald-200/80 bg-emerald-50/80 p-3 text-[11px] text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Preserved automatically across restart:</span>
              </div>
              <ul className="space-y-0.5 pl-5 list-disc text-emerald-800 dark:text-emerald-300">
                <li>Theme ({theme}) &amp; wallpaper ({wallpaperId === 'custom' ? 'custom uploaded photo' : wallpaperId})</li>
                <li>Taskbar layout ({taskbarSettings.position}, {taskbarSettings.opacity}% glass, accent)</li>
                <li>Installed apps ({installedAppIds.length}), bookmarks ({savedNewsIds.length}) &amp; game scores</li>
              </ul>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleDeclineUpdate}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                I Do not agree to update
              </button>
              <button
                type="button"
                onClick={handleAcceptUpdate}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                Yes, I would like to update
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
