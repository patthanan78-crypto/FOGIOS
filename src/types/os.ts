export type ThemeMode = 'light' | 'dark';

export type TaskbarPosition = 'bottom' | 'top' | 'left' | 'right';
export type TaskbarAlignment = 'center' | 'start';
export type TaskbarSize = 'compact' | 'standard' | 'large';
export type TaskbarCorner = 'rounded' | 'soft' | 'sharp';
export type IsoEditionId = 'standard' | 'compact' | 'custom';

export interface TaskbarSettings {
  position: TaskbarPosition;
  alignment: TaskbarAlignment;
  size: TaskbarSize;
  opacity: number; // 45 to 95
  blur: number; // 4 to 24
  cornerStyle: TaskbarCorner;
  showLabels: boolean;
  showNews: boolean;
  showGoogleNews: boolean;
  showClockInTaskbar: boolean;
  autoHide: boolean;
  accentColor: string;
}

export type WindowId =
  | 'files'
  | 'settings'
  | 'news'
  | 'google-news'
  | 'play-store'
  | 'games'
  | 'tiktok'
  | 'browser'
  | 'notes'
  | 'calc'
  | 'terminal'
  | 'music'
  | 'sketch'
  | 'installer'
  | 'about';

export type WallpaperId = 'auto' | 'light' | 'dark' | 'aurora' | 'sunrise' | 'custom';

export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowState {
  id: WindowId;
  title: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized?: boolean;
  restoreRect?: WindowRect;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface IsoVirtualFile {
  name: string; // Display name e.g. README.TXT
  description: string;
  kind: 'script' | 'config' | 'doc';
  content: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  source: string;
  category: 'Technology' | 'Operating Systems' | 'Design' | 'Science' | 'World';
  publishedAt: string;
  readMinutes: number;
  url: string;
}
