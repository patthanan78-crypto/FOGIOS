import { useState } from 'react';
import { Check, Copy, Disc3, Download, FileCode2, FileJson, FileText, Terminal } from 'lucide-react';
import { ASSETS, INSTALL_GUIDES } from '../data/osData';
import type { IsoEditionId, IsoVirtualFile, ThemeMode } from '../types/os';
import { formatBytes, getIsoEditionMeta } from '../utils/isoBuilder';

interface DownloadAndGuideProps {
  edition: IsoEditionId;
  onSelectEdition: (ed: IsoEditionId) => void;
  isoFiles: IsoVirtualFile[];
  isoSizeBytes: number;
  sha256: string;
  onDownloadIso: (targetEdition?: IsoEditionId) => void;
  lastDownloadedName: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCustomizer: () => void;
}

const EDITIONS: IsoEditionId[] = ['standard', 'custom', 'compact'];

export function DownloadAndGuide({
  edition,
  onSelectEdition,
  isoFiles,
  isoSizeBytes,
  sha256,
  onDownloadIso,
  lastDownloadedName,
  theme,
  onToggleTheme,
  onOpenCustomizer,
}: DownloadAndGuideProps) {
  const [selectedPreviewFile, setSelectedPreviewFile] = useState<string>('README.TXT');
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [platform, setPlatform] = useState<keyof typeof INSTALL_GUIDES>('boot');

  const meta = getIsoEditionMeta(edition);
  const previewFile = isoFiles.find((f) => f.name === selectedPreviewFile) ?? isoFiles[0];
  const guide = INSTALL_GUIDES[platform];

  const handleCopy = async (text: string, type: 'hash' | 'cmd') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'hash') {
        setCopiedHash(true);
        setTimeout(() => setCopiedHash(false), 1800);
      } else {
        setCopiedCmd(true);
        setTimeout(() => setCopiedCmd(false), 1800);
      }
    } catch {
      // Clipboard blocked in restricted iframe; silently ignore
    }
  };

  const renderIcon = (kind: IsoVirtualFile['kind']) => {
    if (kind === 'config') return <FileJson className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />;
    if (kind === 'script') return <FileCode2 className="h-4 w-4 text-blue-500 shrink-0" aria-hidden="true" />;
    return <FileText className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />;
  };

  return (
    <>
      {/* Section 1: ISO Download Center & Live Package Inspector */}
      <section
        id="downloads"
        className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 border-t border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Download Foggy Book OS 1.3.1 (Main ISO &amp; Full 64-bit Builder)
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
            The <strong>~{formatBytes(isoSizeBytes)} <span className="font-mono">.iso</span></strong> is the official <strong>FOGI OS 1.3.1 Main Bootable ISO</strong> featuring a dedicated <strong>Wi-Fi Connection button</strong> right in the real OS top bar, Mist Browser, 29 Play Store apps, Foggy Notes, Shell Terminal, Canvas Sketch, Calm Audio, Spotlight (<span className="font-mono text-xs">Ctrl+K</span>), and bundled <span className="font-mono">BUILD_OS.SH</span> + <span className="font-mono">BUILD_OS_DOC.TXT</span>. For the <strong>Full 64-bit Linux Live ISO (~1.4 GB)</strong> with an always-available <strong>Wi-Fi Connection launcher (even offline before Wi-Fi is set up!)</strong>, live nearby Wi-Fi scanning, Chrome, Firefox, VLC, GIMP, LibreOffice, VS Code, Wine, and Minecraft, run <span className="font-mono text-sm">sh BUILD_OS.SH --build</span> below.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Main ISO boots in <strong>PC / Intel Mac</strong> (QEMU, VirtualBox, VMware Legacy BIOS), <strong>Apple Silicon Mac (M1–M4)</strong> via UTM, and <strong>Zelicra</strong> on Android (mount as <strong>CD-ROM</strong>).
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.05fr_1fr] items-stretch">
          {/* Edition Selector & Download Panel */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131823] p-6 sm:p-8">
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Select ISO Edition
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {EDITIONS.map((ed) => {
                    const m = getIsoEditionMeta(ed);
                    const active = edition === ed;
                    return (
                      <button
                        key={ed}
                        type="button"
                        onClick={() => onSelectEdition(ed)}
                        className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                        }`}
                      >
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {m.label.replace(' ISO', '')}
                        </span>
                        <span className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {ed === 'compact' ? '7 files' : '9 files'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-blue-600 shrink-0">
                    <Disc3 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {meta.filename}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      El Torito ISO-9660 · Volume {meta.volumeId} · {formatBytes(isoSizeBytes)}
                    </div>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 pt-1">
                  {meta.summary}
                </p>
              </div>

              {/* Real SHA-256 Checksum */}
              <div className="space-y-1.5 border-t border-slate-200/80 pt-5 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    SHA-256 Checksum
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(sha256, 'hash')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                  >
                    {copiedHash ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="rounded-lg bg-slate-100 dark:bg-slate-900/90 px-3 py-2 font-mono text-[11px] break-all text-slate-700 dark:text-slate-300">
                  {sha256 || 'Calculating checksum...'}
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onDownloadIso(edition)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download Main ISO ({formatBytes(isoSizeBytes)})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const scriptFile = isoFiles.find((f) => f.name === 'BUILD_OS.SH');
                  if (!scriptFile) return;
                  const blob = new Blob([scriptFile.content], { type: 'text/x-shellscript' });
                  const url = URL.createObjectURL(blob);
                  const anchor = document.createElement('a');
                  anchor.href = url;
                  anchor.download = 'BUILD_OS.SH';
                  document.body.appendChild(anchor);
                  anchor.click();
                  document.body.removeChild(anchor);
                  setTimeout(() => URL.revokeObjectURL(url), 3000);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileCode2 className="h-4 w-4" aria-hidden="true" />
                <span>Download BUILD_OS.SH (Real OS Builder)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const docFile = isoFiles.find((f) => f.name === 'BUILD_OS_DOC.TXT');
                  if (!docFile) return;
                  const blob = new Blob([docFile.content], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const anchor = document.createElement('a');
                  anchor.href = url;
                  anchor.download = 'BUILD_OS_DOC.TXT';
                  document.body.appendChild(anchor);
                  anchor.click();
                  document.body.removeChild(anchor);
                  setTimeout(() => URL.revokeObjectURL(url), 3000);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-600/40 bg-emerald-50/80 dark:bg-emerald-950/35 px-4 py-2.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Download BUILD_OS_DOC.TXT (Guide)</span>
              </button>

              <button
                type="button"
                onClick={onOpenCustomizer}
                className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Customize Taskbar
              </button>

              <div className="w-full rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-white">
                  1-step Full ~1.4 GB 64-bit ISO (Debian / Ubuntu Linux, or Windows via WSL2 Debian):
                </div>
                <code className="mt-1.5 block font-mono text-[11px] text-blue-700 dark:text-blue-400 break-all">
                  sh BUILD_OS.SH --build
                </code>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  On Windows first run: <span className="font-mono">wsl --install -d Debian</span> in PowerShell, then run <span className="font-mono">sh /mnt/c/Users/YOURNAME/Downloads/BUILD_OS.SH --build</span>. Output: <span className="font-mono">~/fogi-live/live-image-amd64.hybrid.iso</span>.
                </div>
              </div>

              {lastDownloadedName && (
                <p className="w-full text-xs text-slate-500 dark:text-slate-400">
                  Downloaded <span className="font-mono text-slate-800 dark:text-slate-200">{lastDownloadedName}</span>. Double-click it in your files folder to mount.
                </p>
              )}
            </div>
          </div>

          {/* Live ISO File Tree Preview */}
          <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131823]">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-5 py-3.5">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Contents inside the ISO
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {isoFiles.length} files
              </span>
            </div>

            <div className="grid flex-1 grid-cols-1 sm:grid-cols-[175px_1fr] min-h-[300px]">
              <div className="border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-slate-800 p-2.5 space-y-1 bg-slate-50/70 dark:bg-slate-900/40">
                {isoFiles.map((file) => {
                  const active = previewFile?.name === file.name;
                  return (
                    <button
                      key={file.name}
                      type="button"
                      onClick={() => setSelectedPreviewFile(file.name)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-blue-600'
                          : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {active ? (
                        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        renderIcon(file.kind)
                      )}
                      <span className="font-mono text-[11px] truncate">{file.name}</span>
                    </button>
                  );
                })}
              </div>
              <div className="p-4 overflow-hidden flex flex-col">
                {previewFile && (
                  <>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                      {previewFile.description}
                    </div>
                    <pre className="fogi-scroll flex-1 max-h-[280px] overflow-auto rounded-lg bg-slate-100/90 dark:bg-slate-950/80 p-3 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {previewFile.content}
                    </pre>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Design Architecture Bento Grid */}
      <section
        id="architecture"
        className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 border-t border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Built from the calmest ideas in both desktop worlds
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Foggy Book OS balances spatial clarity with practical speed, giving you one quiet home menu and a taskbar you actually control.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer whitespace-nowrap shrink-0"
          >
            Preview {theme === 'dark' ? 'Light' : 'Dark'} Theme
          </button>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {/* Wide Hardware Showcase */}
          <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131823] flex flex-col">
            <div className="relative h-72 sm:h-80 w-full overflow-hidden bg-slate-200 dark:bg-slate-900">
              <img
                src={ASSETS.laptopShowcase}
                alt="Anodized aluminum laptop displaying the soft misty horizon of Foggy Book OS"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-6 sm:p-7">
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                01. Unified global bar and floating taskbar
              </h3>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Keep essential system controls anchored across the top bar—hamburger home button on the left, live clock and dark mode toggle on the top right—while moving your floating taskbar to whichever screen edge feels most natural.
              </p>
            </div>
          </div>

          {/* Right Stacked Studio Card */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131823] flex flex-col">
            <div className="relative h-56 sm:h-60 w-full overflow-hidden bg-slate-200 dark:bg-slate-900">
              <img
                src={ASSETS.workspaceDetail}
                alt="Minimalist desk setup with display, mechanical keyboard, and linen notebook"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex-1 p-6">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                02. News &amp; Google News built in
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Both curated headlines and direct Google News search live right on your taskbar—ready when you want a briefing, hidden in one toggle when you need quiet focus.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Easy Setup Guide */}
      <section
        id="install-guide"
        className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 border-t border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Set up in three quiet steps
            </h2>
            <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
              Mount the downloaded ISO directly inside your file manager—no extra flashing tools needed for preview setup.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80">
            {(Object.keys(INSTALL_GUIDES) as (keyof typeof INSTALL_GUIDES)[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPlatform(key)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  platform === key
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {INSTALL_GUIDES[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {guide.steps.map((step, index) => (
            <div
              key={step.title}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131823] p-6"
            >
              <div className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400 tabular-nums">
                Step 0{index + 1}
              </div>
              <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {step.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 px-5 py-4 text-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <Terminal className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-400">{guide.commandLabel}</div>
              <code className="block font-mono text-xs sm:text-sm text-white break-all">
                {guide.command}
              </code>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(guide.command, 'cmd')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedCmd ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Command</span>
              </>
            )}
          </button>
        </div>
      </section>
    </>
  );
}
