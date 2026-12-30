import { useEffect, useState } from 'react';
import { FilePlus2, Search, StickyNote, Trash2 } from 'lucide-react';

interface NoteItem {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

const NOTES_STORAGE_KEY = 'fogi_os_notes_v1';

const DEFAULT_NOTES: NoteItem[] = [
  {
    id: 'welcome-131',
    title: 'FOGI OS 1.3.1 Notes',
    body:
      'Welcome to Foggy Notes on FOGI OS 1.3.1!\n\n' +
      '- Wi-Fi Connection Button: Built directly into the top bar, Desktop, and Full 64-bit ISO taskbar (works even offline before internet is connected!).\n' +
      '- Use Spotlight (Ctrl+K) or the top bar Search icon to launch apps quickly.\n' +
      '- Download BUILD_OS.SH and run sh BUILD_OS.SH --build for the 1-step full 64-bit Linux ISO.\n' +
      '- Notes stay saved safely in your browser even after OS updates.',
    updatedAt: 'Dec 30',
  },
  {
    id: 'checklist',
    title: 'Desktop Setup Checklist',
    body:
      '[x] Customize floating taskbar opacity & position\n' +
      '[x] Try Wi-Fi Connection button & Mist Browser\n' +
      '[ ] Test Canvas Sketch Studio or Calm Audio\n' +
      '[ ] Download Main 1.3.1 ISO & BUILD_OS.SH',
    updatedAt: 'Dec 30',
  },
];

function loadNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_NOTES;
}

export function NotesPanel() {
  const [notes, setNotes] = useState<NoteItem[]>(loadNotes);
  const [selectedId, setSelectedId] = useState<string>(() => notes[0]?.id ?? '');
  const [search, setSearch] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // ignore storage errors
    }
  }, [notes]);

  const activeNote = notes.find((n) => n.id === selectedId) ?? notes[0] ?? null;

  const filtered = notes.filter((n) => {
    const q = search.trim().toLowerCase();
    return !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
  });

  const handleCreate = () => {
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const next: NoteItem = {
      id: `note-${Date.now()}`,
      title: `Untitled Note (${notes.length + 1})`,
      body: '',
      updatedAt: stamp,
    };
    setNotes((prev) => [next, ...prev]);
    setSelectedId(next.id);
  };

  const handleUpdate = (patch: Partial<NoteItem>) => {
    if (!activeNote) return;
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNote.id ? { ...n, ...patch, updatedAt: stamp } : n
      )
    );
  };

  const handleDelete = (id: string) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? '');
      }
      return next;
    });
  };

  return (
    <div className="grid h-full min-h-[340px] grid-cols-1 sm:grid-cols-[190px_1fr]">
      <div className="flex flex-col border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 px-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <StickyNote className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            <span>Notes ({notes.length})</span>
          </div>
          <button
            type="button"
            onClick={handleCreate}
            title="New Note"
            className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
          >
            <FilePlus2 className="h-3 w-3" aria-hidden="true" />
            <span>New</span>
          </button>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter notes..."
            className="w-full rounded-md border border-slate-200 bg-white py-1 pl-7 pr-2 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="fogi-scroll flex-1 space-y-1 overflow-y-auto">
          {filtered.map((note) => {
            const active = activeNote?.id === note.id;
            return (
              <div
                key={note.id}
                onClick={() => setSelectedId(note.id)}
                className={`group flex items-start justify-between gap-1.5 rounded-lg p-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-200/70 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold truncate">{note.title || 'Untitled'}</div>
                  <div
                    className={`text-[10px] truncate ${
                      active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {note.updatedAt} · {note.body.slice(0, 28) || 'Empty note'}
                  </div>
                </div>
                {notes.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Delete ${note.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(note.id);
                    }}
                    className={`rounded p-1 opacity-70 hover:opacity-100 cursor-pointer ${
                      active ? 'hover:bg-blue-500 text-white' : 'hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/60'
                    }`}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col p-4">
        {activeNote ? (
          <>
            <input
              type="text"
              value={activeNote.title}
              onChange={(e) => handleUpdate({ title: e.target.value })}
              placeholder="Note title..."
              className="w-full border-b border-slate-200/80 pb-2 font-display text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none bg-transparent dark:border-slate-800 dark:text-white"
            />
            <textarea
              value={activeNote.body}
              onChange={(e) => handleUpdate({ body: e.target.value })}
              placeholder="Start typing..."
              className="fogi-scroll mt-3 flex-1 min-h-[220px] w-full resize-none bg-transparent text-xs leading-relaxed text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-200"
            />
            <div className="mt-2 flex items-center justify-between border-t border-slate-200/80 pt-2 text-[11px] text-slate-400 dark:border-slate-800">
              <span>Saved locally ({activeNote.updatedAt})</span>
              <span className="font-mono tabular-nums">{activeNote.body.length} chars</span>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-xs text-slate-500">
            Click New to create a note.
          </div>
        )}
      </div>
    </div>
  );
}
