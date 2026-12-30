import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  ExternalLink,
  Globe,
  Home,
  Loader2,
  RotateCcw,
  Search,
  WifiOff,
} from 'lucide-react';

interface BrowserPanelProps {
  isConnected?: boolean;
  onOpenWifiSettings?: () => void;
}

type ViewMode = 'home' | 'search' | 'iframe' | 'blocked';

interface WikiSearchResult {
  pageid: number;
  title: string;
  snippet: string;
}

const QUICK_SITES = [
  {
    label: 'Home',
    url: 'foggy://home',
    mode: 'home' as const,
  },
  {
    label: 'Wikipedia',
    url: 'https://en.wikipedia.org/wiki/Main_Page',
    mode: 'search' as const,
    query: 'Foggy',
  },
  {
    label: 'Example.com',
    url: 'https://example.com',
    mode: 'iframe' as const,
  },
  {
    label: 'Google',
    url: 'https://www.google.com',
    mode: 'blocked' as const,
  },
  {
    label: 'YouTube',
    url: 'https://www.youtube.com',
    mode: 'blocked' as const,
  },
  {
    label: 'TikTok',
    url: 'https://www.tiktok.com',
    mode: 'blocked' as const,
  },
  {
    label: 'GitHub',
    url: 'https://github.com',
    mode: 'blocked' as const,
  },
  {
    label: 'Get Chrome',
    url: 'https://www.google.com/chrome/',
    mode: 'blocked' as const,
  },
] as const;

const BLOCKED_DOMAINS = [
  'google.',
  'youtube.',
  'tiktok.',
  'roblox.',
  'minecraft.net',
  'github.com',
  'facebook.',
  'instagram.',
  'x.com',
  'twitter.',
];

function safeHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname || rawUrl;
  } catch {
    return rawUrl;
  }
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'");
}

function resolveNavigation(raw: string): {
  mode: ViewMode;
  url: string;
  query?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'foggy://home' || trimmed === 'about:home') {
    return { mode: 'home', url: 'foggy://home' };
  }

  const hasProtocol = /^https?:\/\//i.test(trimmed);
  const looksLikeDomain = !trimmed.includes(' ') && trimmed.includes('.');

  if (!hasProtocol && !looksLikeDomain) {
    return {
      mode: 'search',
      url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(trimmed)}`,
      query: trimmed,
    };
  }

  const candidateUrl = hasProtocol ? trimmed : `https://${trimmed}`;
  const lower = candidateUrl.toLowerCase();

  if (lower.includes('wikipedia.org')) {
    const searchParam = lower.includes('search=')
      ? decodeURIComponent(candidateUrl.split('search=')[1]?.split('&')[0] || '')
      : '';
    return {
      mode: 'search',
      url: candidateUrl,
      query: searchParam || 'Linux operating system',
    };
  }

  if (BLOCKED_DOMAINS.some((domain) => lower.includes(domain))) {
    return { mode: 'blocked', url: candidateUrl };
  }

  return { mode: 'iframe', url: candidateUrl };
}

export function BrowserPanel({ isConnected = true, onOpenWifiSettings }: BrowserPanelProps) {
  const [inputUrl, setInputUrl] = useState('');
  const [activeUrl, setActiveUrl] = useState('foggy://home');
  const [viewMode, setViewMode] = useState<ViewMode>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<WikiSearchResult[]>([]);
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const runLiveSearch = async (query: string) => {
    const clean = query.trim();
    if (!clean) return;
    setIsLoadingSearch(true);
    setSearchError(null);
    try {
      const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        clean
      )}&utf8=&format=json&origin=*`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        query?: { search?: WikiSearchResult[] };
      };
      setResults(json.query?.search ?? []);
    } catch {
      setSearchError('Could not reach live search right now. Check your Wi-Fi connection or open in a new tab.');
      setResults([]);
    } finally {
      setIsLoadingSearch(false);
    }
  };

  useEffect(() => {
    if (viewMode === 'search' && searchQuery && isConnected) {
      void runLiveSearch(searchQuery);
    }
  }, [viewMode, searchQuery, reloadKey, isConnected]);

  const navigate = (raw: string, forcedMode?: ViewMode, forcedQuery?: string) => {
    const resolved = resolveNavigation(raw);
    const nextMode = forcedMode ?? resolved.mode;
    const nextQuery = forcedQuery ?? resolved.query ?? '';
    setInputUrl(resolved.url === 'foggy://home' ? '' : resolved.url);
    setActiveUrl(resolved.url);
    setViewMode(nextMode);
    if (nextQuery) setSearchQuery(nextQuery);
    setReloadKey((k) => k + 1);
  };

  const externalHref =
    activeUrl === 'foggy://home'
      ? searchQuery
        ? `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`
        : 'https://www.google.com'
      : activeUrl;

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F141E]">
      {/* Top Browser Toolbar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(inputUrl);
        }}
        className="flex flex-nowrap items-center gap-1.5 border-b border-slate-200/85 bg-slate-50/90 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900/75"
      >
        <button
          type="button"
          onClick={() => navigate('foggy://home', 'home')}
          title="Home"
          aria-label="Browser Home"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          title="Reload"
          aria-label="Reload page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="relative flex-1 min-w-0">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            placeholder="Search or enter website URL..."
            className="w-full min-w-0 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <button
          type="submit"
          className="inline-flex h-7 items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span>Go</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </button>

        <a
          href={externalHref}
          target="_blank"
          rel="noopener noreferrer"
          title="Open in real browser tab"
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 whitespace-nowrap"
        >
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
          <span className="hidden sm:inline">New Tab</span>
        </a>
      </form>

      {/* Single-Row Scrollable Bookmarks Bar */}
      <div className="fogi-scroll flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-slate-200/70 bg-white px-2.5 py-1.5 dark:border-slate-800/80 dark:bg-[#111724]">
        {QUICK_SITES.map((site) => {
          const isActive =
            (site.mode === 'home' && viewMode === 'home') ||
            (site.mode !== 'home' && activeUrl === site.url && viewMode !== 'home');
          return (
            <button
              key={site.label}
              type="button"
              onClick={() => navigate(site.url, site.mode, 'query' in site ? site.query : undefined)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {site.label}
            </button>
          );
        })}
      </div>

      {/* Viewport */}
      <div className="relative flex-1 overflow-y-auto overflow-x-hidden bg-slate-50/70 dark:bg-[#0B101A]">
        {!isConnected ? (
          <div className="flex min-h-full flex-col items-center justify-center p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
              <WifiOff className="h-6 w-6" aria-hidden="true" />
            </div>
            <h4 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
              No Internet Connection
            </h4>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Wi-Fi is turned off in FOGI OS. Turn Wi-Fi back on from the top bar to browse the web.
            </p>
            {onOpenWifiSettings && (
              <button
                type="button"
                onClick={onOpenWifiSettings}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                Open Wi-Fi Settings
              </button>
            )}
          </div>
        ) : viewMode === 'home' ? (
          <div className="mx-auto flex max-w-lg flex-col items-center px-5 py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </div>
            <h4 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
              Mist Browser
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Search live topics inside this window, load embeddable web pages, or jump straight into any site in a full tab.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigate(inputUrl || 'Foggy Book');
              }}
              className="mt-5 flex w-full items-center gap-2"
            >
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="Search any topic or type example.com..."
                className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>

            <div className="mt-6 grid w-full grid-cols-2 sm:grid-cols-4 gap-2.5 text-left">
              {QUICK_SITES.filter((s) => s.mode !== 'home').map((site) => (
                <button
                  key={site.label}
                  type="button"
                  onClick={() =>
                    navigate(site.url, site.mode, 'query' in site ? site.query : undefined)
                  }
                  className="flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200/90 bg-white p-3 hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900/75 dark:hover:border-blue-600 transition-colors cursor-pointer"
                >
                  <span className="w-full text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {site.label}
                  </span>
                  <span className="mt-1 w-full text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {site.mode === 'blocked' ? 'New Tab' : 'Opens Inside'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : viewMode === 'search' ? (
          <div className="mx-auto max-w-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  Live Results for &ldquo;{searchQuery}&rdquo;
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Live encyclopedia search inside Mist Browser
                </p>
              </div>
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 shrink-0"
              >
                <span>Search on Google</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            {isLoadingSearch ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Searching...</span>
              </div>
            ) : searchError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {searchError}
              </div>
            ) : results.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                No instant summary matches for &ldquo;{searchQuery}&rdquo;. Try Google Search above.
              </div>
            ) : (
              <div className="space-y-2">
                {results.map((item) => {
                  const articleUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
                    item.title.replace(/ /g, '_')
                  )}`;
                  return (
                    <a
                      key={item.pageid}
                      href={articleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-xl border border-slate-200/90 bg-white p-3.5 hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900/75 dark:hover:border-blue-500 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 truncate">
                          {item.title}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
                        {stripHtmlTags(item.snippet)}...
                      </p>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        ) : viewMode === 'iframe' ? (
          <iframe
            key={`${activeUrl}-${reloadKey}`}
            src={activeUrl}
            title="Mist Browser viewport"
            className="h-full w-full min-h-[280px] border-0 bg-white"
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
          />
        ) : (
          <div className="flex min-h-full flex-col items-center justify-center p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Globe className="h-6 w-6" aria-hidden="true" />
            </div>
            <h4 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
              Open {safeHostname(activeUrl)} directly
            </h4>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              This site does not allow embedding inside another window. Open it directly in a browser tab, or use Chromium/Chrome inside the full 64-bit OS built with <span className="font-mono">BUILD_OS.SH</span>.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <a
                href={activeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open in New Tab</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => navigate('foggy://home', 'home')}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Back to Mist Home
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
