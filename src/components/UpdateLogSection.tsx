import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { UPDATE_LOG_ENTRIES, type UpdateCategory } from '../data/updateLog';

const FILTERS: ('All' | UpdateCategory)[] = ['All', 'Apps & Games', 'Real OS / ISO', 'Website'];

export function UpdateLogSection() {
  const [filter, setFilter] = useState<'All' | UpdateCategory>('All');

  const entries = useMemo(() => {
    if (filter === 'All') return UPDATE_LOG_ENTRIES;
    return UPDATE_LOG_ENTRIES.filter((entry) => entry.category === filter);
  }, [filter]);

  return (
    <section
      id="update-log"
      className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 border-t border-slate-200/80 dark:border-slate-800/80 scroll-mt-20"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Release History</span>
          </div>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Update Log
          </h2>
          <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
            See everything new across the Foggy Book OS website preview, apps, games, and the bootable ISO releases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === item
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 divide-y divide-slate-200/80 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#131823]">
        {entries.map((entry) => (
          <article
            key={entry.version}
            className="grid gap-4 p-6 sm:p-7 md:grid-cols-[190px_1fr]"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  {entry.version}
                </span>
                {entry.isLatest && (
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                    Latest
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {entry.date}
              </div>
              <div className="pt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {entry.category}
              </div>
            </div>

            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {entry.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {entry.summary}
              </p>
              <ul className="mt-3.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {entry.changes.map((change) => (
                  <li key={change} className="flex items-start gap-2.5">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{change}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
