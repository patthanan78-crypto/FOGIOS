import { useEffect, useRef, useState } from 'react';
import { Download, Terminal } from 'lucide-react';
import type { IsoVirtualFile, ThemeMode, WindowId } from '../types/os';

interface TerminalPanelProps {
  osVersion: string;
  theme: ThemeMode;
  wifiConnected: boolean;
  wifiSsid: string;
  isoFilename: string;
  isoFiles: IsoVirtualFile[];
  installedAppCount: number;
  onDownloadFile: (filename: string) => void;
  onOpenWindow: (id: WindowId) => void;
  onTriggerUpdate: () => void;
}

interface LogEntry {
  id: number;
  cmd?: string;
  output: string;
}

export function TerminalPanel({
  osVersion,
  theme,
  wifiConnected,
  wifiSsid,
  isoFilename,
  isoFiles,
  installedAppCount,
  onDownloadFile,
  onOpenWindow,
  onTriggerUpdate,
}: TerminalPanelProps) {
  const [input, setInput] = useState('');
  const [entries, setEntries] = useState<LogEntry[]>([
    {
      id: 1,
      output:
        `Foggy Book OS (FOGI OS ${osVersion} Main ISO) Shell\n` +
        `Type "help" for commands, "neofetch" for system info, or "cat BUILD_OS_DOC.TXT".`,
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  const append = (cmd: string, output: string) => {
    setEntries((prev) => [...prev, { id: Date.now() + Math.random(), cmd, output }]);
  };

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');

    if (cmd === 'clear') {
      setEntries([]);
      return;
    }

    if (cmd === 'help') {
      append(
        trimmed,
        [
          'Available commands:',
          '  help                 Show this command list',
          '  neofetch             Display FOGI OS system summary',
          '  ls                   List files bundled in the 1.3.1 Main ISO',
          '  cat <FILE>           Print file (e.g. cat BUILD_OS_DOC.TXT, cat BUILD_OS.SH)',
          '  download <FILE>      Download ISO file (e.g. download BUILD_OS.SH)',
          '  wifi                 Show Wi-Fi status',
          '  open <app>           Open notes, calc, browser, games, store, files, settings',
          '  update               Open OS non-destructive update prompt',
          '  clear                Clear terminal output',
        ].join('\n')
      );
      return;
    }

    if (cmd === 'uname' || cmd === 'version') {
      append(trimmed, `Foggy Book OS (FOGI OS) ${osVersion} — Main ISO (ISO-9660 + El Torito)`);
      return;
    }

    if (cmd === 'date') {
      append(trimmed, new Date().toString());
      return;
    }

    if (cmd === 'wifi') {
      append(
        trimmed,
        wifiConnected
          ? `Wi-Fi: CONNECTED (${wifiSsid})\nReal Linux driver helper: /usr/local/bin/connect-wifi`
          : 'Wi-Fi: OFF or offline. Enable Wi-Fi from the top bar.'
      );
      return;
    }

    if (cmd === 'neofetch') {
      append(
        trimmed,
        [
          '   ____  ____  ______ ____     OS: Foggy Book OS ' + osVersion + ' Main ISO',
          '  / __// __ \\/ ____//  _/     Volume: ' + isoFilename,
          ' / _/ / / / / / __  / /       Shell: fogi-sh 1.3.1',
          '/_/   \\____/\\____//___/       Theme: ' + theme + ' mode',
          `                              Wi-Fi: ${wifiConnected ? wifiSsid : 'Off'}`,
          `                              Installed Store Apps: ${installedAppCount}`,
          '                              Builder Script: BUILD_OS.SH + BUILD_OS_DOC.TXT',
        ].join('\n')
      );
      return;
    }

    if (cmd === 'ls') {
      append(
        trimmed,
        isoFiles.map((f) => `${f.name.padEnd(18, ' ')} [${f.kind}]  ${f.description}`).join('\n')
      );
      return;
    }

    if (cmd === 'cat') {
      if (!arg) {
        append(trimmed, 'Usage: cat <FILENAME>  (example: cat BUILD_OS_DOC.TXT)');
        return;
      }
      const match = isoFiles.find((f) => f.name.toLowerCase() === arg.toLowerCase());
      if (!match) {
        append(trimmed, `cat: ${arg}: No such file in ISO volume`);
        return;
      }
      append(trimmed, match.content.trimEnd());
      return;
    }

    if (cmd === 'download') {
      const target = arg || 'BUILD_OS.SH';
      const match = isoFiles.find((f) => f.name.toLowerCase() === target.toLowerCase());
      if (!match) {
        append(trimmed, `download: ${target}: File not found. Try ls.`);
        return;
      }
      onDownloadFile(match.name);
      append(trimmed, `Downloading ${match.name} (${match.content.length} bytes)...`);
      return;
    }

    if (cmd === 'update') {
      onTriggerUpdate();
      append(trimmed, 'Opening FOGI OS Update dialog (all data & settings preserved)...');
      return;
    }

    if (cmd === 'open') {
      const map: Record<string, WindowId> = {
        notes: 'notes',
        calc: 'calc',
        calculator: 'calc',
        browser: 'browser',
        mist: 'browser',
        games: 'games',
        store: 'play-store',
        'play-store': 'play-store',
        files: 'files',
        settings: 'settings',
        music: 'music',
        sketch: 'sketch',
        installer: 'installer',
      };
      const winId = map[arg.toLowerCase()];
      if (!winId) {
        append(trimmed, `Unknown app "${arg}". Try: notes, calc, browser, games, store, music, sketch, files`);
        return;
      }
      onOpenWindow(winId);
      append(trimmed, `Launched ${winId}.`);
      return;
    }

    append(trimmed, `${cmd}: command not found. Type "help".`);
  };

  return (
    <div className="flex h-full flex-col bg-[#0B1018] text-slate-100 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-2">
        <div className="flex items-center gap-2 text-[11px] text-slate-300">
          <Terminal className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span>fogi@foggybook:~ ({isoFilename})</span>
        </div>
        <div className="flex items-center gap-1.5">
          {(['neofetch', 'ls'] as const).map((quick) => (
            <button
              key={quick}
              type="button"
              onClick={() => runCommand(quick)}
              className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              {quick}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onDownloadFile('BUILD_OS.SH')}
            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>BUILD_OS.SH</span>
          </button>
        </div>
      </div>

      <div className="fogi-scroll flex-1 overflow-y-auto p-3 space-y-2.5 leading-relaxed">
        {entries.map((entry) => (
          <div key={entry.id} className="space-y-1">
            {entry.cmd !== undefined && (
              <div className="text-emerald-400">
                <span className="text-blue-400">fogi@foggybook:~$</span> {entry.cmd}
              </div>
            )}
            <pre className="whitespace-pre-wrap break-words text-[11px] text-slate-200">
              {entry.output}
            </pre>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(input);
          setInput('');
        }}
        className="flex items-center gap-2 border-t border-slate-800 bg-slate-900/90 px-3 py-2"
      >
        <span className="text-blue-400 shrink-0">fogi@foggybook:~$</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type help, neofetch, ls, or cat BUILD_OS_DOC.TXT..."
          className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
        />
      </form>
    </div>
  );
}
