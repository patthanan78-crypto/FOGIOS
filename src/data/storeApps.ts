import type { WindowId } from '../types/os';

export type StoreCategory =
  | 'Games'
  | 'Productivity'
  | 'Media'
  | 'Utilities'
  | 'Web'
  | 'Creative';

export type StoreIconName =
  | 'Gamepad2'
  | 'ExternalLink'
  | 'Calculator'
  | 'StickyNote'
  | 'Music'
  | 'Terminal'
  | 'Camera'
  | 'Clock'
  | 'BookOpen'
  | 'Compass'
  | 'Video'
  | 'Palette'
  | 'Code2'
  | 'MessageSquare'
  | 'Film'
  | 'FileSpreadsheet'
  | 'Box'
  | 'Globe'
  | 'Cpu'
  | 'Headphones';

export interface StoreApp {
  id: string;
  name: string;
  developer: string;
  category: StoreCategory;
  sizeLabel: string;
  description: string;
  icon: StoreIconName;
  accent: string;
  launchWindow?: WindowId;
  externalUrl?: string;
  featured?: boolean;
}

export const STORE_APPS: StoreApp[] = [
  {
    id: 'games-arcade',
    name: 'FOGI Games Arcade',
    developer: 'Foggy Book Studio',
    category: 'Games',
    sizeLabel: '2.1 MB',
    description: '4 real playable games built in: Snake, Brick Breaker, Tic-Tac-Toe, and Memory Match.',
    icon: 'Gamepad2',
    accent: '#059669',
    launchWindow: 'games',
    featured: true,
  },
  {
    id: 'browser',
    name: 'Mist Browser',
    developer: 'Foggy Book Studio',
    category: 'Web',
    sizeLabel: 'FOGI OS 1.1+',
    description: 'Included in FOGI OS 1.1+ & 1.3.1 Main ISO. Fast web browser with live search and quick sites.',
    icon: 'Compass',
    accent: '#0D9488',
    launchWindow: 'browser',
    featured: true,
  },
  {
    id: 'notes',
    name: 'Foggy Notes',
    developer: 'Foggy Book Studio',
    category: 'Productivity',
    sizeLabel: '1.4 MB',
    description: 'Persistent multi-note workspace saved locally across restarts and OS updates.',
    icon: 'StickyNote',
    accent: '#D97706',
    launchWindow: 'notes',
    featured: true,
  },
  {
    id: 'calc',
    name: 'Calculator',
    developer: 'FOGI Core Apps',
    category: 'Utilities',
    sizeLabel: '920 KB',
    description: 'Clean everyday & scientific calculator with keyboard entry and calculation history.',
    icon: 'Calculator',
    accent: '#2563EB',
    launchWindow: 'calc',
  },
  {
    id: 'terminal',
    name: 'FOGI Shell Terminal',
    developer: 'FOGI Core Apps',
    category: 'Utilities',
    sizeLabel: '1.6 MB',
    description: 'Interactive command shell to inspect BUILD_OS.SH, README.TXT, neofetch, and Wi-Fi status.',
    icon: 'Terminal',
    accent: '#334155',
    launchWindow: 'terminal',
    featured: true,
  },
  {
    id: 'music',
    name: 'Calm Audio & Focus',
    developer: 'Northwave Labs',
    category: 'Media',
    sizeLabel: '1.9 MB',
    description: 'Built-in Web Audio ambient soundscapes (Rain, Fjord Drone, Breeze) + 25m Focus Timer.',
    icon: 'Headphones',
    accent: '#7C3AED',
    launchWindow: 'music',
  },
  {
    id: 'sketch',
    name: 'Canvas Sketch Studio',
    developer: 'Foggy Book Studio',
    category: 'Creative',
    sizeLabel: '2.4 MB',
    description: 'Interactive drawing & whiteboard canvas with brush sizes, colors, and PNG export.',
    icon: 'Palette',
    accent: '#EC4899',
    launchWindow: 'sketch',
    featured: true,
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    developer: 'TikTok Pte. Ltd.',
    category: 'Media',
    sizeLabel: 'Web App',
    description: 'Official TikTok launcher with For You, Following, Explore & LIVE. Also in BUILD_OS.SH.',
    icon: 'Video',
    accent: '#0F172A',
    launchWindow: 'tiktok',
  },
  {
    id: 'minecraft-official',
    name: 'Minecraft (Official)',
    developer: 'Mojang Studios',
    category: 'Games',
    sizeLabel: 'Real OS / Site',
    description: 'Only on the full 64-bit OS (BUILD_OS.SH includes Java 17, OpenGL & install-minecraft).',
    icon: 'ExternalLink',
    accent: '#16A34A',
    externalUrl: 'https://www.minecraft.net/download',
  },
  {
    id: 'roblox-official',
    name: 'Roblox (Official)',
    developer: 'Roblox Corporation',
    category: 'Games',
    sizeLabel: 'External',
    description: 'Requires Windows, macOS, iOS, or Android (not bundled inside the Main ISO).',
    icon: 'ExternalLink',
    accent: '#E11D48',
    externalUrl: 'https://www.roblox.com/download',
  },
  {
    id: 'steam',
    name: 'Steam',
    developer: 'Valve Corporation',
    category: 'Games',
    sizeLabel: 'Official Site',
    description: 'PC game library, Proton Linux compatibility, and cloud saves for desktop OS setups.',
    icon: 'Gamepad2',
    accent: '#1E293B',
    externalUrl: 'https://store.steampowered.com/about/',
  },
  {
    id: 'epic-games',
    name: 'Epic Games Store',
    developer: 'Epic Games, Inc.',
    category: 'Games',
    sizeLabel: 'Official Site',
    description: 'PC storefront and Unreal Engine hub for Windows and macOS.',
    icon: 'Box',
    accent: '#0F172A',
    externalUrl: 'https://store.epicgames.com/download',
  },
  {
    id: 'godot-engine',
    name: 'Godot Engine',
    developer: 'Godot Foundation',
    category: 'Creative',
    sizeLabel: 'Open Source',
    description: 'Lightweight cross-platform 2D & 3D game engine for Linux, Windows, and macOS.',
    icon: 'Cpu',
    accent: '#0284C7',
    externalUrl: 'https://godotengine.org/download/',
  },
  {
    id: 'google-chrome',
    name: 'Google Chrome',
    developer: 'Google LLC',
    category: 'Web',
    sizeLabel: 'BUILD_OS / Site',
    description: 'Full browser with downloads. BUILD_OS.SH includes install-chrome for Linux.',
    icon: 'Compass',
    accent: '#2563EB',
    externalUrl: 'https://www.google.com/chrome/',
  },
  {
    id: 'firefox',
    name: 'Mozilla Firefox',
    developer: 'Mozilla Foundation',
    category: 'Web',
    sizeLabel: 'BUILD_OS / Site',
    description: 'Privacy-first open-source browser bundled in BUILD_OS.SH as firefox-esr.',
    icon: 'Globe',
    accent: '#EA580C',
    externalUrl: 'https://www.mozilla.org/firefox/new/',
  },
  {
    id: 'vscode',
    name: 'Visual Studio Code',
    developer: 'Microsoft',
    category: 'Creative',
    sizeLabel: 'BUILD_OS / Site',
    description: 'Code editor with extensions and Git. Use install-vscode inside BUILD_OS.SH.',
    icon: 'Code2',
    accent: '#0284C7',
    externalUrl: 'https://code.visualstudio.com/download',
  },
  {
    id: 'github-desktop',
    name: 'GitHub Desktop',
    developer: 'GitHub, Inc.',
    category: 'Creative',
    sizeLabel: 'Official Site',
    description: 'Visual Git workflow for managing repositories, branches, and pull requests.',
    icon: 'Code2',
    accent: '#1E293B',
    externalUrl: 'https://desktop.github.com/',
  },
  {
    id: 'discord',
    name: 'Discord',
    developer: 'Discord Inc.',
    category: 'Web',
    sizeLabel: 'Official Site',
    description: 'Voice, video, and community chat app available for Linux .deb, Windows, and macOS.',
    icon: 'MessageSquare',
    accent: '#4F46E5',
    externalUrl: 'https://discord.com/download',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    developer: 'Google LLC',
    category: 'Media',
    sizeLabel: 'BUILD_OS / Web',
    description: 'Video streaming & subscriptions. Included as open-youtube launcher in BUILD_OS.SH.',
    icon: 'Film',
    accent: '#DC2626',
    externalUrl: 'https://www.youtube.com/',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    developer: 'Spotify AB',
    category: 'Media',
    sizeLabel: 'Official Site',
    description: 'Music and podcast streaming across web, Linux, Windows, and macOS.',
    icon: 'Music',
    accent: '#16A34A',
    externalUrl: 'https://www.spotify.com/download/',
  },
  {
    id: 'vlc',
    name: 'VLC Media Player',
    developer: 'VideoLAN',
    category: 'Media',
    sizeLabel: 'BUILD_OS / Site',
    description: 'Universal offline video & audio player pre-installed by BUILD_OS.SH.',
    icon: 'Film',
    accent: '#EA580C',
    externalUrl: 'https://www.videolan.org/vlc/',
  },
  {
    id: 'obs-studio',
    name: 'OBS Studio',
    developer: 'OBS Project',
    category: 'Media',
    sizeLabel: 'Official Site',
    description: 'Open-source screen recording and live streaming studio.',
    icon: 'Camera',
    accent: '#334155',
    externalUrl: 'https://obsproject.com/download',
  },
  {
    id: 'gimp',
    name: 'GIMP Image Editor',
    developer: 'The GIMP Team',
    category: 'Creative',
    sizeLabel: 'BUILD_OS / Site',
    description: 'Layered photo retouching and graphics editor included in BUILD_OS.SH.',
    icon: 'Palette',
    accent: '#475569',
    externalUrl: 'https://www.gimp.org/downloads/',
  },
  {
    id: 'blender',
    name: 'Blender 3D',
    developer: 'Blender Foundation',
    category: 'Creative',
    sizeLabel: 'Official Site',
    description: 'Professional 3D modeling, animation, sculpting, and rendering suite.',
    icon: 'Box',
    accent: '#D97706',
    externalUrl: 'https://www.blender.org/download/',
  },
  {
    id: 'figma',
    name: 'Figma',
    developer: 'Figma, Inc.',
    category: 'Creative',
    sizeLabel: 'Web / Desktop',
    description: 'Collaborative UI design and prototyping tool in your browser or desktop.',
    icon: 'Palette',
    accent: '#7C3AED',
    externalUrl: 'https://www.figma.com/downloads/',
  },
  {
    id: 'libreoffice',
    name: 'LibreOffice',
    developer: 'The Document Foundation',
    category: 'Productivity',
    sizeLabel: 'BUILD_OS / Site',
    description: 'Offline Word, Spreadsheet & Presentation suite bundled in BUILD_OS.SH.',
    icon: 'FileSpreadsheet',
    accent: '#0D9488',
    externalUrl: 'https://www.libreoffice.org/download/download-libreoffice/',
  },
  {
    id: 'notion',
    name: 'Notion',
    developer: 'Notion Labs, Inc.',
    category: 'Productivity',
    sizeLabel: 'Official Site',
    description: 'Connected docs, wikis, and project boards across desktop and web.',
    icon: 'BookOpen',
    accent: '#0F172A',
    externalUrl: 'https://www.notion.so/desktop',
  },
  {
    id: 'reader',
    name: 'Book Reader',
    developer: 'Foggy Book Studio',
    category: 'Productivity',
    sizeLabel: '9.6 MB',
    description: 'Distraction-free EPUB, Markdown, and PDF reading library.',
    icon: 'BookOpen',
    accent: '#4F46E5',
  },
  {
    id: 'clock',
    name: 'World Clock',
    developer: 'FOGI Core Apps',
    category: 'Utilities',
    sizeLabel: '2.4 MB',
    description: 'Time zones, timers, and focus alarms linked to the top-right clock.',
    icon: 'Clock',
    accent: '#0284C7',
  },
];
