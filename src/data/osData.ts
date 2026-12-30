import type { NewsArticle, TaskbarSettings, WallpaperId } from '../types/os';

export const ASSETS = {
  wallpaperLight: '/src/assets/images/fogi_wallpaper_light_1798536047234.jpg',
  wallpaperDark: '/src/assets/images/fogi_wallpaper_dark_1798536048198.jpg',
  wallpaperAurora: '/src/assets/images/fogi_wallpaper_aurora_1798562591915.jpg',
  wallpaperSunrise: '/src/assets/images/fogi_wallpaper_sunrise_1798562593822.jpg',
  laptopShowcase: '/src/assets/images/fogi_laptop_showcase_1798536048440.jpg',
  workspaceDetail: '/src/assets/images/fogi_workspace_detail_1798536049351.jpg',
} as const;

export const CURRENT_OS_VERSION = '1.3.1';

export function compareOsVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export const WALLPAPER_PRESETS: { id: Exclude<WallpaperId, 'custom'>; label: string; src?: string }[] = [
  { id: 'auto', label: 'Auto (Theme)' },
  { id: 'light', label: 'Misty Lake', src: ASSETS.wallpaperLight },
  { id: 'dark', label: 'Twilight Ridge', src: ASSETS.wallpaperDark },
  { id: 'aurora', label: 'Aurora Fjord', src: ASSETS.wallpaperAurora },
  { id: 'sunrise', label: 'Golden Sunrise', src: ASSETS.wallpaperSunrise },
];

export const DEFAULT_TASKBAR_SETTINGS: TaskbarSettings = {
  position: 'bottom',
  alignment: 'center',
  size: 'standard',
  opacity: 76,
  blur: 16,
  cornerStyle: 'rounded',
  showLabels: false,
  showNews: true,
  showGoogleNews: true,
  showClockInTaskbar: false,
  autoHide: false,
  accentColor: '#2563EB',
};

export const ACCENT_SWATCHES = [
  { name: 'Alpine Blue', value: '#2563EB' },
  { name: 'Slate Indigo', value: '#4F46E5' },
  { name: 'Fjord Teal', value: '#0D9488' },
  { name: 'Nordic Graphite', value: '#334155' },
  { name: 'Amber Dusk', value: '#D97706' },
  { name: 'Rose Clay', value: '#E11D48' },
] as const;

export const NEWS_ARTICLES: NewsArticle[] = [
  {
    id: 'os-hybrid-shells',
    title: 'Why hybrid desktop shells are gaining momentum among creators',
    summary:
      'More personal computer users are gravitating toward calm global menu bars paired with flexible floating taskbars that keep key workflows one click away without visual clutter.',
    source: 'Foggy Book Editorial',
    category: 'Operating Systems',
    publishedAt: '2 hours ago',
    readMinutes: 4,
    url: 'https://news.google.com/search?q=desktop+operating+system+design',
  },
  {
    id: 'iso-setup-modern',
    title: 'Portable ISO-9660 setup packages simplify cross-platform configuration',
    summary:
      'Bundling readable JSON profiles alongside lightweight shell scripts inside a single mountable disc image lets enthusiasts test and share desktop layouts cleanly across Windows, macOS, and Linux.',
    source: 'Systems Journal',
    category: 'Technology',
    publishedAt: '5 hours ago',
    readMinutes: 3,
    url: 'https://news.google.com/search?q=ISO+operating+system+installer',
  },
  {
    id: 'taskbar-ergonomics',
    title: 'Floating docks vs. docked bars: finding your optimal workspace rhythm',
    summary:
      'Display studies show vertical left or right taskbars preserve vertical reading room on widescreen laptops, while centered bottom docks speed up short pointer jumps on desktop monitors.',
    source: 'Interface Quarterly',
    category: 'Design',
    publishedAt: 'Yesterday',
    readMinutes: 5,
    url: 'https://news.google.com/search?q=UI+taskbar+dock+ergonomics',
  },
  {
    id: 'dark-mode-contrast',
    title: 'Balanced twilight palettes reduce eye strain during late-night writing',
    summary:
      'Replacing harsh pure-black backgrounds with soft slate tones and calibrated contrast layers improves legibility for long editing and reading sessions.',
    source: 'Display Lab Notes',
    category: 'Science',
    publishedAt: '2 days ago',
    readMinutes: 3,
    url: 'https://news.google.com/search?q=dark+mode+ergonomics+display',
  },
  {
    id: 'arm-pc-growth',
    title: 'Next-generation low-power PC architectures reshape laptop battery life',
    summary:
      'Dual-architecture operating systems targeting both x86_64 and ARM64 firmware continue to close the gap between fanless silence and workstation responsiveness.',
    source: 'Hardware Dispatch',
    category: 'Technology',
    publishedAt: '3 days ago',
    readMinutes: 6,
    url: 'https://news.google.com/search?q=ARM64+laptop+operating+system',
  },
  {
    id: 'global-computing-shift',
    title: 'Open standards keep local file ownership at the center of personal computing',
    summary:
      'Plain-text configuration files, verifiable SHA-256 checksums, and offline-ready installers remain core priorities for users building long-lasting personal setups.',
    source: 'World Tech Review',
    category: 'World',
    publishedAt: '4 days ago',
    readMinutes: 4,
    url: 'https://news.google.com/search?q=local+first+computing+open+standards',
  },
];

export const GOOGLE_NEWS_TOPICS = [
  {
    label: 'Top Stories',
    description: 'Breaking headlines and curated global coverage on Google News.',
    url: 'https://news.google.com/topstories',
  },
  {
    label: 'Technology',
    description: 'Hardware releases, software engineering, and operating systems.',
    url: 'https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtVnVHZ0pWVXlnQVAB',
  },
  {
    label: 'Science',
    description: 'Research breakthroughs, physics, space, and computing science.',
    url: 'https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtVnVHZ0pWVXlnQVAB',
  },
  {
    label: 'Business',
    description: 'Global markets, tech companies, and product announcements.',
    url: 'https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pWVXlnQVAB',
  },
  {
    label: 'World',
    description: 'International stories and regional reporting worldwide.',
    url: 'https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtVnVHZ0pWVXlnQVAB',
  },
  {
    label: 'Operating Systems',
    description: 'Live Google News search for OS updates and desktop shells.',
    url: 'https://news.google.com/search?q=operating+system+update',
  },
] as const;

export const INSTALL_GUIDES = {
  boot: {
    label: 'PC / Zelicra',
    steps: [
      {
        title: 'Boot Main ISO on PC (QEMU / VirtualBox / VMware)',
        detail: 'Mount the downloaded .iso as an optical drive (CD/ISO) with "Enable EFI" turned OFF (Legacy BIOS mode) and at least 256 MB RAM.',
      },
      {
        title: 'Run smoothly in Zelicra (Android)',
        detail: 'Mount the .iso as CD-ROM (not hard disk), choose Standard/Bochs VGA, and switch to Trackpad/Mouse mode with the 1.1 KB dirty-rect cursor.',
      },
      {
        title: 'Keyboard & mouse shortcuts',
        detail: 'Click with mouse/trackpad or use Left/Right/Tab across the slim floating taskbar, 1-6 for windows, H/M for the tall Startup Menu, T for Light/Dark, P to power off, and R to restart.',
      },
    ],
    commandLabel: 'Boot directly with QEMU (PC / Intel Mac / Linux)',
    command: 'qemu-system-x86_64 -cdrom FOGI-OS-1.3.1-FoggyBook.iso -boot d -m 256',
  },
  windows: {
    label: 'Windows',
    steps: [
      {
        title: 'Download the Main ISO',
        detail: 'Click Download Main ISO above to save FOGI-OS-1.3.1-FoggyBook.iso (or your Custom Config ISO) into your Downloads folder.',
      },
      {
        title: 'Mount directly in File Explorer',
        detail: 'Double-click the .iso file (or right-click and select Mount). Windows mounts it as a virtual drive labeled FOGI_OS_1_3_1.',
      },
      {
        title: 'Inspect files and run setup',
        detail: 'Open README.TXT to review the package, or double-click SETUP.BAT to copy CONFIG.JSON into %USERPROFILE%\\.fogi-os.',
      },
    ],
    commandLabel: 'PowerShell SHA-256 verification',
    command: 'Get-FileHash .\\FOGI-OS-1.3.1-FoggyBook.iso -Algorithm SHA256',
  },
  macos: {
    label: 'MacBook / iMac',
    steps: [
      {
        title: 'Apple Silicon MacBook & iMac (M1–M4)',
        detail: 'Open UTM (free on macOS), create a new Emulate → Other (x86_64) VM with 256 MB RAM, attach this .iso as CD/DVD, and boot. Apple Silicon Macs are ARM64, so UTM handles x86_64 smoothly.',
      },
      {
        title: 'Intel MacBook & iMac',
        detail: 'Boot directly with QEMU, VirtualBox, or VMware Fusion in Legacy BIOS mode (EFI disabled). Zero background bloat keeps CPU usage minimal.',
      },
      {
        title: 'Mount & export profile on macOS',
        detail: 'Double-click the .iso in Finder to mount FOGI_OS_1_3_1, then run sh INSTALL.SH in Terminal to save your CONFIG.JSON profile to ~/.fogi-os.',
      },
    ],
    commandLabel: 'Run in Terminal via Homebrew QEMU (MacBook / iMac)',
    command: 'brew install qemu && qemu-system-x86_64 -cdrom ~/Downloads/FOGI-OS-1.3.1-FoggyBook.iso -boot d -m 256',
  },
  linux: {
    label: 'Linux',
    steps: [
      {
        title: 'Download the Main ISO',
        detail: 'Save FOGI-OS-1.3.1-FoggyBook.iso to your preferred directory.',
      },
      {
        title: 'Mount via File Manager or CLI',
        detail: 'Right-click the file and choose Open With Disk Image Mounter, or mount it as a loop device using the command below.',
      },
      {
        title: 'Apply your configuration',
        detail: 'Run sh INSTALL.SH from the mounted directory to copy CONFIG.JSON into ~/.fogi-os.',
      },
    ],
    commandLabel: 'Loop mount command',
    command: 'sudo mount -o loop FOGI-OS-1.3.1-FoggyBook.iso /mnt && sh /mnt/INSTALL.SH',
  },
} as const;
