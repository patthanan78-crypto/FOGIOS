import { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Newspaper, Search } from 'lucide-react';
import { GOOGLE_NEWS_TOPICS, NEWS_ARTICLES } from '../data/osData';
import type { NewsArticle } from '../types/os';

const CATEGORIES = ['All', 'Operating Systems', 'Technology', 'Design', 'Science', 'World'] as const;

interface NewsWindowContentProps {
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onOpenGoogleNews: () => void;
}

export function NewsWindowContent({
  savedIds,
  onToggleSave,
  onOpenGoogleNews,
}: NewsWindowContentProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NEWS_ARTICLES.filter((item) => {
      const matchesCat = category === 'All' || item.category === category;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [category, query]);

  if (selectedArticle) {
    const isSaved = savedIds.includes(selectedArticle.id);
    return (
      <div className="space-y-4 p-5">
        <button
          type="button"
          onClick={() => setSelectedArticle(null)}
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
        >
          Back to headlines
        </button>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{selectedArticle.category}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedArticle.source}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedArticle.publishedAt}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedArticle.readMinutes} min read</span>
          </div>
          <h3 className="font-display text-lg font-semibold leading-snug text-slate-900 dark:text-white">
            {selectedArticle.title}
          </h3>
        </div>

        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {selectedArticle.summary}
        </p>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Built directly into the Foggy Book OS floating taskbar, News keeps key computing and world briefs calm, searchable, and free from intrusive popups. Open live coverage anytime via Google News.
        </p>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <a
            href={selectedArticle.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors"
          >
            <span>Explore on Google News</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => onToggleSave(selectedArticle.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Bookmark
              className="h-3.5 w-3.5"
              fill={isSaved ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>{isSaved ? 'Saved' : 'Save Story'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Foggy Book News
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Curated dispatches paired with live Google News search.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenGoogleNews}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open Google News</span>
        </button>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter headlines..."
          className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
        />
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
            No matching stories. Try clearing the search filter.
          </div>
        ) : (
          filtered.map((article) => {
            const isSaved = savedIds.includes(article.id);
            return (
              <div key={article.id} className="flex items-start justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => setSelectedArticle(article)}
                  className="text-left group cursor-pointer flex-1 min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{article.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.source}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.publishedAt}</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400 transition-colors">
                    {article.title}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {article.summary}
                  </p>
                </button>
                <button
                  type="button"
                  aria-label={isSaved ? 'Remove bookmark' : 'Save story'}
                  onClick={() => onToggleSave(article.id)}
                  className={`mt-1 shrink-0 rounded p-1.5 transition-colors cursor-pointer ${
                    isSaved
                      ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Bookmark
                    className="h-3.5 w-3.5"
                    fill={isSaved ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function GoogleNewsWindowContent() {
  const [searchTerm, setSearchTerm] = useState('operating systems');
  const encodedQuery = encodeURIComponent(searchTerm.trim() || 'top technology news');
  const searchUrl = `https://news.google.com/search?q=${encodedQuery}`;

  return (
    <div className="space-y-5 p-5">
      <div className="space-y-1">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Google News Quick Hub
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Search live stories or jump straight to Google News topics in a new tab.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const anchor = document.createElement('a');
          anchor.href = searchUrl;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Google News..."
            aria-label="Search Google News"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
          />
        </div>
        <a
          href={searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Search Google News</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </form>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {GOOGLE_NEWS_TOPICS.map((topic) => (
          <a
            key={topic.label}
            href={topic.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-lg border border-slate-200/90 bg-slate-50/70 p-3.5 hover:border-blue-400 hover:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-blue-500/60 dark:hover:bg-slate-800/70 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                {topic.label}
              </span>
              <ExternalLink
                className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0"
                aria-hidden="true"
              />
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {topic.description}
            </p>
          </a>
        ))}
      </div>
    </div>
  );
}
