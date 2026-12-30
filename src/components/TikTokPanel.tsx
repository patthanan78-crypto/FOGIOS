import { Compass, ExternalLink, Radio, Upload, Users, Video } from 'lucide-react';

const TIKTOK_LINKS = [
  {
    label: 'For You Feed',
    description: 'Personalized short-form videos on official TikTok.',
    url: 'https://www.tiktok.com/foryou',
    icon: Video,
  },
  {
    label: 'Following',
    description: 'Latest posts from creators you follow.',
    url: 'https://www.tiktok.com/following',
    icon: Users,
  },
  {
    label: 'Explore',
    description: 'Trending topics, clips, gaming, and music.',
    url: 'https://www.tiktok.com/explore',
    icon: Compass,
  },
  {
    label: 'LIVE',
    description: 'Watch live streams and creator broadcasts.',
    url: 'https://www.tiktok.com/live',
    icon: Radio,
  },
  {
    label: 'Upload Studio',
    description: 'Post a new video from your TikTok account.',
    url: 'https://www.tiktok.com/upload',
    icon: Upload,
  },
] as const;

export function TikTokPanel() {
  return (
    <div className="space-y-4 p-5">
      <div className="rounded-2xl border border-slate-200 bg-slate-950 p-5 text-white dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-sm">
            <div className="inline-flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                <Video className="h-4 w-4 text-[#00F2EA]" aria-hidden="true" />
              </span>
              <h3 className="font-display text-lg font-bold tracking-tight">
                TikTok
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Official TikTok launcher for Foggy Book OS. Watch real videos, follow creators, and stream LIVE directly on TikTok.
            </p>
          </div>

          <a
            href="https://www.tiktok.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FE2C55] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#e3254b] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open TikTok</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {TIKTOK_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.label}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700 dark:hover:bg-slate-800/80 transition-colors"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Icon className="mt-0.5 h-4 w-4 text-slate-700 dark:text-slate-300 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {item.label}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {item.description}
                  </div>
                </div>
              </div>
              <ExternalLink
                className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            </a>
          );
        })}
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        TikTok blocks embedding inside desktop preview windows for security, so links open official <span className="font-mono">tiktok.com</span> in a new tab. On the full 64-bit Linux OS (<span className="font-mono">BUILD_OS.SH</span>), run <span className="font-mono">open-tiktok</span> to launch it as a standalone app window.
      </p>
    </div>
  );
}
