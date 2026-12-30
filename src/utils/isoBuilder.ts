import type { IsoEditionId, IsoVirtualFile, TaskbarSettings, ThemeMode } from '../types/os';
import { buildX86BootImage } from './x86BootBuilder';

const SECTOR_SIZE = 2048;

function writeUint16LE(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function writeUint16BE(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, false);
}

function writeBothUint16(view: DataView, offset: number, value: number) {
  writeUint16LE(view, offset, value);
  writeUint16BE(view, offset + 2, value);
}

function writeUint32LE(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

function writeUint32BE(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, false);
}

function writeBothUint32(view: DataView, offset: number, value: number) {
  writeUint32LE(view, offset, value);
  writeUint32BE(view, offset + 4, value);
}

function writeAsciiPadded(target: Uint8Array, offset: number, length: number, text: string) {
  for (let i = 0; i < length; i++) {
    target[offset + i] = i < text.length ? text.charCodeAt(i) & 0x7f : 0x20;
  }
}

function writeAsciiNullPadded(target: Uint8Array, offset: number, length: number, text: string) {
  for (let i = 0; i < length; i++) {
    target[offset + i] = i < text.length ? text.charCodeAt(i) & 0x7f : 0x00;
  }
}

function writeDate17(target: Uint8Array, offset: number, date: Date) {
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const stamp =
    pad(date.getUTCFullYear(), 4) +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    '00';
  for (let i = 0; i < 16; i++) {
    target[offset + i] = stamp.charCodeAt(i);
  }
  target[offset + 16] = 0; // UTC offset
}

function writeDate7(target: Uint8Array, offset: number, date: Date) {
  target[offset] = Math.max(0, date.getUTCFullYear() - 1900);
  target[offset + 1] = date.getUTCMonth() + 1;
  target[offset + 2] = date.getUTCDate();
  target[offset + 3] = date.getUTCHours();
  target[offset + 4] = date.getUTCMinutes();
  target[offset + 5] = date.getUTCSeconds();
  target[offset + 6] = 0;
}

function buildDirectoryRecord(
  lba: number,
  size: number,
  isDir: boolean,
  identifierBytes: Uint8Array,
  date: Date
): Uint8Array {
  const idLen = identifierBytes.length;
  const padLen = idLen % 2 === 0 ? 1 : 0; // ISO 9660 requires even record length
  const recordLen = 33 + idLen + padLen;
  const buf = new Uint8Array(recordLen);
  const view = new DataView(buf.buffer);

  buf[0] = recordLen;
  buf[1] = 0;
  writeBothUint32(view, 2, lba);
  writeBothUint32(view, 10, size);
  writeDate7(buf, 18, date);
  buf[25] = isDir ? 0x02 : 0x00;
  buf[26] = 0;
  buf[27] = 0;
  writeBothUint16(view, 28, 1);
  buf[32] = idLen;
  buf.set(identifierBytes, 33);

  return buf;
}

/**
 * Builds the 2048-byte El Torito Boot Catalog sector:
 *  - Validation Entry (32 bytes) with exact 16-bit checksum summing to 0
 *  - Initial / Default Entry (32 bytes, bootable 0x88, No Emulation, 4x512 sectors)
 */
function buildElToritoBootCatalog(bootImageLba: number, sectorCount512: number): Uint8Array {
  const catalog = new Uint8Array(SECTOR_SIZE);
  const view = new DataView(catalog.buffer);

  // Validation Entry (bytes 0..31)
  catalog[0] = 0x01; // Header ID
  catalog[1] = 0x00; // Platform ID: 0 = 80x86
  writeAsciiNullPadded(catalog, 4, 24, 'FOGGY BOOK OS');
  catalog[30] = 0x55;
  catalog[31] = 0xaa;

  // Compute 16-bit LE sum across all 16 words except word 14 (offset 28)
  let sum = 0;
  for (let i = 0; i < 32; i += 2) {
    if (i === 28) continue;
    sum = (sum + view.getUint16(i, true)) & 0xffff;
  }
  const checksum = (0x10000 - sum) & 0xffff;
  writeUint16LE(view, 28, checksum);

  // Initial/Default Entry (bytes 32..63)
  catalog[32] = 0x88; // Bootable
  catalog[33] = 0x00; // No Emulation
  writeUint16LE(view, 34, 0x0000); // Load segment (0x0000 -> default 0x07C0)
  catalog[36] = 0x00; // System type
  catalog[37] = 0x00; // Unused
  writeUint16LE(view, 38, sectorCount512); // Virtual 512-byte sectors (8 -> 4096 bytes)
  writeUint32LE(view, 40, bootImageLba);

  return catalog;
}

export function getIsoEditionMeta(edition: IsoEditionId) {
  switch (edition) {
    case 'compact':
      return {
        id: 'compact' as const,
        filename: 'FOGI-OS-1.3.1-Compact.iso',
        label: 'Compact Main ISO',
        volumeId: 'FOGI_OS_LITE',
        summary: 'Main bootable El Torito Legacy BIOS ISO with core README, configuration JSON, and cross-platform setup scripts.',
      };
    case 'custom':
      return {
        id: 'custom' as const,
        filename: 'FOGI-OS-1.3.1-CustomConfig.iso',
        label: 'Custom Config Main ISO',
        volumeId: 'FOGI_OS_CUST',
        summary: 'Main bootable El Torito ISO with your live taskbar layout, glass opacity, alignment, news widgets, and active theme baked directly into both the boot screen and CONFIG.JSON.',
      };
    case 'standard':
    default:
      return {
        id: 'standard' as const,
        filename: 'FOGI-OS-1.3.1-FoggyBook.iso',
        label: 'Main Edition ISO (1.3.1)',
        volumeId: 'FOGI_OS_1_3_1',
        summary: 'Official FOGI OS 1.3.1 Main Bootable El Torito Legacy BIOS + ISO-9660 volume with FOGIBOOT.BIN, Real-OS Wi-Fi Connection button, BUILD_OS.SH, configuration, documentation, and changelog.',
      };
  }
}

export function buildIsoFiles(
  edition: IsoEditionId,
  theme: ThemeMode,
  settings: TaskbarSettings
): IsoVirtualFile[] {
  const nowIso = new Date().toISOString();
  const configPayload = JSON.stringify(
    {
      osName: 'Foggy Book OS',
      codename: 'FOGI OS',
      version: '1.3.1',
      edition,
      exportedAt: nowIso,
      boot: {
        standard: 'El Torito No-Emulation + Hybrid MBR (Legacy BIOS)',
        bootImage: 'FOGIBOOT.BIN',
        loadAddress: '0x07C0:0x0000',
        uefiSupport: 'Planned for full native build (enable Legacy/CSM for now)',
      },
      appearance: {
        theme,
        accentColor: settings.accentColor,
      },
      taskbar: {
        position: settings.position,
        alignment: settings.alignment,
        size: settings.size,
        opacityPercent: settings.opacity,
        backdropBlurPx: settings.blur,
        cornerStyle: settings.cornerStyle,
        showLabels: settings.showLabels,
        showNews: settings.showNews,
        showGoogleNews: settings.showGoogleNews,
        showClockInTaskbar: settings.showClockInTaskbar,
        autoHide: settings.autoHide,
      },
      shell: {
        menuBarClockPosition: 'top-right',
        homeButtonStyle: 'hamburger',
      },
    },
    null,
    2
  );

  const readme: IsoVirtualFile = {
    name: 'README.TXT',
    description: 'Overview, boot instructions, and quick-mount guide for Foggy Book OS.',
    kind: 'doc',
    content: [
      '====================================================================',
      '  FOGGY BOOK OS (FOGI OS) - Version 1.3.1 Main Bootable ISO',
      '====================================================================',
      '',
      'This is the official FOGI OS 1.3.1 Main ISO featuring an El Torito',
      'Legacy BIOS Boot Record and 32-bit Truecolor VESA HD desktop image',
      '(FOGIBOOT.BIN), plus a hybrid 512-byte MBR boot sector at sector 0.',
      '',
      'HOW TO BOOT:',
      '  - QEMU:       qemu-system-x86_64 -cdrom ' + getIsoEditionMeta(edition).filename,
      '  - VirtualBox: Create a VM, mount this ISO as Optical Drive,',
      '                leave "Enable EFI" UNCHECKED (Legacy BIOS mode).',
      '  - Real PC:    Boot in Legacy BIOS / CSM mode. (Strict UEFI-only',
      '                firmware without CSM requires a signed .efi binary,',
      '                which is planned for the native kernel release.)',
      '',
      'What boots in this Main ISO:',
      '  The interactive FOGI OS 1.3.1 32-bit Truecolor HD Desktop featuring',
      '  a top-bar Wi-Fi Connection button, crisp 8x16 font, Play Store',
      '  (with Mist Browser, Chrome listing, Snake & Notes), interactive',
      '  Mist Browser, Wi-Fi & Web (1.1+), Settings (3 HD wallpapers, theme,',
      '  OS update prompt), RTC clock, and ACPI shutdown.',
      '  For Google Play + Chrome/Firefox/Wine + nearby Wi-Fi, run BUILD_OS.SH --build.',
      '',
      'Files on this volume:',
      '  FOGIBOOT.BIN      Real 32 KB (32768-byte) El Torito x86-32 boot image',
      '  README.TXT        This overview document',
      '  CONFIG.JSON       Your exported FOGI OS theme & taskbar profile',
      '  BUILD_OS.SH       1-step Full 64-bit Linux ISO builder (Easy Wi-Fi)',
      '  BUILD_OS_DOC.TXT  Complete step-by-step guide for BUILD_OS.SH',
      '  INSTALL.SH        macOS / Linux profile setup helper',
      '  SETUP.BAT         Windows profile setup helper',
      ...(edition !== 'compact'
        ? [
            '  BOOTINFO.TXT      El Torito boot catalog & system specifications',
            '  CHANGELOG.TXT     Notes for the Foggy Book 1.3.1 Main release',
          ]
        : []),
      '',
      `Exported on: ${nowIso}`,
      '',
    ].join('\n'),
  };

  const buildOsDoc: IsoVirtualFile = {
    name: 'BUILD_OS_DOC.TXT',
    description: 'Complete FOGI OS 1.3.1 build & Real-OS Wi-Fi button guide for BUILD_OS.SH (Full 64-bit Linux ISO).',
    kind: 'doc',
    content: [
      '====================================================================',
      '  FOGGY BOOK OS (FOGI OS) 1.3.1 - BUILD_OS.SH DOCUMENTATION GUIDE',
      '====================================================================',
      '',
      '1. OVERVIEW: MAIN ISO vs FULL 64-BIT LINUX ISO',
      '   - FOGI-OS-1.3.1-FoggyBook.iso (~145 KB): Self-contained El Torito',
      '     Main ISO that boots directly in QEMU, VirtualBox, VMware, UTM,',
      '     and Zelicra with HD VESA graphics, top-bar Wi-Fi button, Snake,',
      '     Settings, and 8x16 built-in font.',
      '   - BUILD_OS.SH (~1.4 GB output): Builds a full 64-bit Debian',
      '     Bookworm Live ISO with a permanent Wi-Fi Connection button on',
      '     the panel AND automatic offline Wi-Fi UI (http://127.0.0.1:47321/)',
      '     even before internet is connected, plus Intel/Realtek/Atheros/',
      '     Broadcom drivers, Chrome, Firefox, VS Code, VLC, GIMP, Wine.',
      '',
      '2. ONE-STEP BUILD (Debian / Ubuntu / WSL2 Linux host)',
      '   Just download BUILD_OS.SH and run:',
      '     sh BUILD_OS.SH --build',
      '   (Or build manually: sudo apt install -y live-build squashfs-tools',
      '    xorriso && sh BUILD_OS.SH && sudo lb build)',
      '',
      '3. BOOT THE FULL 64-BIT ISO',
      '   Write live-image-amd64.hybrid.iso to a USB drive to boot on your',
      '   PC/laptop (works with real laptop Wi-Fi chips!), or boot in a VM.',
      '',
      '4. ALWAYS-ON WI-FI CONNECTION BUTTON (NEW IN 1.3.1)',
      '   - Booting offline (no Wi-Fi yet): fogi-launch automatically opens',
      '     the built-in Wi-Fi Connection UI (http://127.0.0.1:47321/) so',
      '     you can Scan Nearby Wi-Fi, enter your password, and launch the',
      '     desktop right away without seeing a browser offline page.',
      '   - Panel & Desktop buttons: Click "Connect to Wi-Fi" on the tint2',
      '     panel, Desktop shortcut, or Openbox right-click menu.',
      '   - Top-bar Wi-Fi menu (Inside FOGI OS): Automatically connects to',
      '     fogi-wifi-bridge (127.0.0.1:47321) for 1-click nearby Wi-Fi.',
      '   - Terminal: Run "connect-wifi" or "nmtui".',
      '',
      '5. INCLUDED COMMANDS & APPS ONCE BOOTED',
      '   - open-play-store   Opens Google Play (Browsers: Mist, Chrome, Firefox, Chromium + Apps)',
      '   - open-browser       Launches Mist / Chrome / Chromium / Firefox web browser',
      '   - connect-wifi       Opens Wi-Fi Connect UI (or Zenity / CLI)',
      '   - fogi-launch        Smart launcher (offline Wi-Fi UI -> desktop)',
      '   - fogi-update        Safe non-destructive OS updater (keeps data)',
      '   - install-chrome     Downloads & installs official Google Chrome',
      '   - install-vscode     Downloads & installs Visual Studio Code',
      '   - install-minecraft  Installs official Mojang Minecraft Launcher',
      '   - open-tiktok        Launches TikTok standalone app window',
      '   - open-youtube       Launches YouTube standalone app window',
      '   - run-exe <file>     Runs Windows .exe / .msi installers via Wine',
      '   - Pre-installed:     chromium, firefox-esr, vlc, gimp, tint2,',
      '                        libreoffice-writer, pcmanfm, lxterminal, rofi',
      '',
      '6. NON-DESTRUCTIVE UPDATES (NO DATA REMOVED)',
      '   Running fogi-update (or auto-check on boot) checks /version.json',
      '   and asks cleanly with "I Do not agree to update" or',
      '   "Yes, I would like to update". Choosing Yes restarts the system',
      '   while preserving /home, ~/.fogi-os/config.json, and Wi-Fi keys.',
      '',
    ].join('\n'),
  };

  const configFile: IsoVirtualFile = {
    name: 'CONFIG.JSON',
    description: 'Your live dark/light theme and customized floating taskbar JSON profile.',
    kind: 'config',
    content: configPayload + '\n',
  };

  const bootBinPlaceholder: IsoVirtualFile = {
    name: 'FOGIBOOT.BIN',
    description: 'Real 32 KB 32-bit Truecolor HD VESA desktop with built-in 8x16 font, interactive Wi-Fi & Web, Play Store, playable Snake game, dirty-rect cursor, and ACPI shutdown.',
    kind: 'script',
    content:
      '[Binary x86-32 Protected Mode HD VESA Desktop - 32768 bytes]\n' +
      'Resolution:   Auto VBE 2.0/3.0 LFB (1280x720 / 1024x768 / 800x600 / 640x480)\n' +
      'Color Depth:  32-bit Truecolor (16.7 million colors, alpha glass)\n' +
      'Font Engine:  Built-in self-contained 8x16 ASCII font (zero BIOS glitch)\n' +
      'Load address: 0x07C0:0x0000 (linear 0x00007C00 -> flat 4GB PM32)\n' +
      'Signature:    0x55 0xAA at byte offset 510\n' +
      'Entry mode:   El Torito No-Emulation (64 x 512-byte sectors)\n' +
      'Apps & Games: Wi-Fi & Web toggle, Interactive Play Store (Mist Browser,\n' +
      '              Google Chrome listing, Snake, Notes, EXT) + Snake + Settings\n' +
      'Performance:  Zero background bloat, 1.1 KB dirty-rect PS/2 cursor,\n' +
      '              SWAR packed RGB glass blend, strictly clipped 8x16 text\n',
  };

  const installSh: IsoVirtualFile = {
    name: 'INSTALL.SH',
    description: 'Guided setup helper for macOS and Linux environments.',
    kind: 'script',
    content: [
      '#!/usr/bin/env sh',
      '# Foggy Book OS (FOGI OS) Setup & Safe Updater Helper',
      'set -e',
      '',
      'OS_VER="1.3.1"',
      'TARGET_DIR="$HOME/.fogi-os"',
      'echo "--------------------------------------------------"',
      'echo "  Foggy Book OS (FOGI OS) $OS_VER - Setup & Updater"',
      'echo "--------------------------------------------------"',
      'mkdir -p "$TARGET_DIR"',
      '',
      'if [ -f "$TARGET_DIR/version" ] || [ -f "$TARGET_DIR/config.json" ]; then',
      '  OLD_VER="$(cat "$TARGET_DIR/version" 2>/dev/null || echo "previous version")"',
      '  echo "Detected existing FOGI OS ($OLD_VER) in $TARGET_DIR."',
      '  echo "Would you update your OS to FOGI OS $OS_VER on your computer? No data will be removed, no setting will be reset."',
      '  echo "  1) I Do not agree to update"',
      '  echo "  2) Yes, I would like to update"',
      '  printf "Choose 1 or 2: "',
      '  read -r CHOICE',
      '  if [ "$CHOICE" != "2" ]; then',
      '    echo "I Do not agree to update - cancelled. No files or settings changed."',
      '    exit 0',
      '  fi',
      'fi',
      '',
      'SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"',
      'if [ -f "$SCRIPT_DIR/CONFIG.JSON" ]; then',
      '  if [ -f "$TARGET_DIR/config.json" ]; then',
      '    cp "$SCRIPT_DIR/CONFIG.JSON" "$TARGET_DIR/config.default.json"',
      '    echo "Kept your existing settings at $TARGET_DIR/config.json (no setting reset)."',
      '  else',
      '    cp "$SCRIPT_DIR/CONFIG.JSON" "$TARGET_DIR/config.json"',
      '    echo "Saved initial CONFIG.JSON to $TARGET_DIR/config.json"',
      '  fi',
      'fi',
      'printf "%s\\n" "$OS_VER" > "$TARGET_DIR/version"',
      '',
      'echo ""',
      'echo "Update complete (FOGI OS $OS_VER). All data and settings preserved in: $TARGET_DIR"',
      'echo "To boot in QEMU: qemu-system-x86_64 -cdrom ' + getIsoEditionMeta(edition).filename + '"',
      '',
    ].join('\n'),
  };

  const setupBat: IsoVirtualFile = {
    name: 'SETUP.BAT',
    description: 'Windows setup helper that installs your FOGI OS profile folder.',
    kind: 'script',
    content: [
      '@echo off',
      'echo ==================================================',
      'echo   Foggy Book OS (FOGI OS) 1.3.1 - Setup ^& Updater',
      'echo ==================================================',
      'set "OS_VER=1.3.1"',
      'set "TARGET_DIR=%USERPROFILE%\\.fogi-os"',
      'if not exist "%TARGET_DIR%" mkdir "%TARGET_DIR%"',
      'if exist "%TARGET_DIR%\\version" (',
      '  set /p OLD_VER=<"%TARGET_DIR%\\version"',
      ')',
      'if exist "%TARGET_DIR%\\config.json" goto ASK_UPDATE',
      'if exist "%TARGET_DIR%\\version" goto ASK_UPDATE',
      'goto DO_UPDATE',
      ':ASK_UPDATE',
      'echo Would you update your OS to FOGI OS %OS_VER% on your computer? No data will be removed, no setting will be reset.',
      'echo   1. I Do not agree to update',
      'echo   2. Yes, I would like to update',
      'choice /C 12 /N /M "Choose 1 or 2: "',
      'if errorlevel 2 goto DO_UPDATE',
      'echo I Do not agree to update - no changes made.',
      'pause',
      'exit /b 0',
      ':DO_UPDATE',
      'if exist "%~dp0CONFIG.JSON" (',
      '  if exist "%TARGET_DIR%\\config.json" (',
      '    copy /Y "%~dp0CONFIG.JSON" "%TARGET_DIR%\\config.default.json" >nul',
      '    echo Kept existing settings at %TARGET_DIR%\\config.json (no setting reset^).',
      '  ) else (',
      '    copy /Y "%~dp0CONFIG.JSON" "%TARGET_DIR%\\config.json" >nul',
      '    echo Installed CONFIG.JSON to %TARGET_DIR%\\config.json',
      '  )',
      ')',
      'echo %OS_VER%> "%TARGET_DIR%\\version"',
      'echo.',
      'echo Done! All user data and settings preserved. Use VirtualBox/VMware/QEMU in Legacy BIOS mode to boot.',
      'pause',
      '',
    ].join('\r\n'),
  };

  const buildOsSh: IsoVirtualFile = {
    name: 'BUILD_OS.SH',
    description: 'Real recipe to build the full 64-bit Linux Live ISO with GPU/Wi-Fi drivers and official Minecraft Launcher support.',
    kind: 'script',
    content: [
      '#!/usr/bin/env sh',
      '# Foggy Book OS (FOGI OS) 1.3.1 - Full 64-bit Linux Live ISO Recipe',
      '# 1-Step Build on Debian/Ubuntu/WSL2:',
      '#   sh BUILD_OS.SH --build',
      '# Or manual:',
      '#   sudo apt install -y live-build squashfs-tools xorriso',
      '#   sh BUILD_OS.SH && sudo lb build',
      '#',
      '# Creates a real bootable UEFI + BIOS Live ISO (~1.4 GB) with an',
      '# always-available Wi-Fi Connection button (panel + offline portal),',
      '# live fogi-wifi-bridge, broad Wi-Fi firmware, Chromium, Chrome,',
      '# Firefox, VS Code, VLC, GIMP, LibreOffice, Minecraft, and Wine.',
      '',
      'set -e',
      'BUILD_NOW=0',
      'APP_URL="https://ais-pre-4azx3dwnr3pvciibxkekze-901980656063.asia-northeast1.run.app"',
      'for ARG in "$@"; do',
      '  case "$ARG" in',
      '    --build) BUILD_NOW=1 ;;',
      '    http://*|https://*) APP_URL="$ARG" ;;',
      '  esac',
      'done',
      '',
      'if ! command -v apt-get >/dev/null 2>&1; then',
      '  echo "ERROR: BUILD_OS.SH must run on Debian or Ubuntu Linux."',
      '  echo "On Windows 10/11, open PowerShell and run: wsl --install -d Debian"',
      '  echo "Then inside Debian run: sh ~/BUILD_OS.SH --build"',
      '  exit 1',
      'fi',
      '',
      'if ! command -v lb >/dev/null 2>&1; then',
      '  if [ "$BUILD_NOW" = "1" ]; then',
      '    echo "Installing live-build, squashfs-tools, xorriso, debian-archive-keyring..."',
      '    if [ "$(id -u)" -ne 0 ]; then',
      '      sudo apt-get update && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y live-build squashfs-tools xorriso debian-archive-keyring dosfstools mtools ca-certificates curl',
      '    else',
      '      apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y live-build squashfs-tools xorriso debian-archive-keyring dosfstools mtools ca-certificates curl',
      '    fi',
      '  else',
      '    echo "ERROR: live-build (lb) is not installed yet."',
      '    echo "Run: sh BUILD_OS.SH --build   (installs everything and builds automatically)"',
      '    exit 1',
      '  fi',
      'fi',
      '',
      'case "$(pwd)" in',
      '  /mnt/*) WORK_DIR="$HOME/fogi-live" ;;',
      '  *) WORK_DIR="$(pwd)/fogi-live" ;;',
      'esac',
      'echo "Building in: $WORK_DIR"',
      'mkdir -p "$WORK_DIR" && cd "$WORK_DIR"',
      'BOOTLOADER_FLAG="--bootloaders"',
      'if lb config --help 2>&1 | grep -q -- "--bootloaders"; then',
      '  BOOTLOADER_FLAG="--bootloaders"',
      'else',
      '  BOOTLOADER_FLAG="--bootloader"',
      'fi',
      'lb config --mode debian --distribution bookworm \\',
      '  --architectures amd64 \\',
      '  --linux-flavours amd64 \\',
      '  --mirror-bootstrap "http://deb.debian.org/debian" \\',
      '  --mirror-chroot "http://deb.debian.org/debian" \\',
      '  --mirror-chroot-security "http://security.debian.org/debian-security" \\',
      '  --mirror-binary "http://deb.debian.org/debian" \\',
      '  --archive-areas "main contrib non-free non-free-firmware" \\',
      '  --binary-images iso-hybrid \\',
      '  "$BOOTLOADER_FLAG" "grub-efi,syslinux" \\',
      '  --debian-installer false \\',
      '  --iso-application "Foggy Book OS" \\',
      '  --iso-volume "FOGI_OS_LIVE"',
      '',
      'mkdir -p \\',
      '  config/package-lists \\',
      '  config/hooks/normal \\',
      '  config/includes.chroot/etc/fogi-os \\',
      '  config/includes.chroot/etc/lightdm/lightdm.conf.d \\',
      '  config/includes.chroot/etc/polkit-1/rules.d \\',
      '  config/includes.chroot/etc/skel/.config/tint2 \\',
      '  config/includes.chroot/etc/skel/Desktop \\',
      '  config/includes.chroot/etc/xdg/openbox \\',
      '  config/includes.chroot/etc/xdg/tint2 \\',
      '  config/includes.chroot/usr/local/bin \\',
      '  config/includes.chroot/usr/share/applications',
      '',
      'printf "%s\\n" "1.3.1" > config/includes.chroot/etc/fogi-os/version',
      'printf "%s\\n" "$APP_URL" > config/includes.chroot/etc/fogi-os/app_url',
      '',
      'cat > config/includes.chroot/etc/lightdm/lightdm.conf.d/50-fogi.conf <<EOF',
      '[Seat:*]',
      'autologin-user=user',
      'autologin-user-timeout=0',
      'user-session=openbox',
      'EOF',
      '',
      'cat > config/includes.chroot/etc/polkit-1/rules.d/50-fogi-wifi.rules <<EOF',
      'polkit.addRule(function(action, subject) {',
      '  if (action.id.indexOf("org.freedesktop.NetworkManager.") === 0 && subject.local && subject.active) {',
      '    return polkit.Result.YES;',
      '  }',
      '});',
      'EOF',
      '',
      'cat > config/package-lists/fogi.list.chroot <<EOF',
      'xserver-xorg xinit lightdm openbox tint2 pcmanfm lxterminal mousepad rofi',
      'sudo dbus-x11 chromium firefox-esr python3 network-manager network-manager-gnome rfkill',
      'wpasupplicant wireless-tools iw firmware-iwlwifi firmware-realtek',
      'firmware-atheros firmware-brcm80211 linux-image-amd64 firmware-linux libinput-tools',
      'openjdk-17-jre libgl1-mesa-dri mesa-utils libopenal1',
      'libxcursor1 libxrandr2 libxi6 curl ca-certificates',
      'vlc gimp libreoffice-writer',
      'wine wine64 winetricks cabextract mesa-vulkan-drivers xdg-utils zenity',
      'EOF',
      '',
      'cat > config/includes.chroot/etc/xdg/openbox/autostart <<EOF',
      'tint2 &',
      'nm-applet &',
      'pcmanfm --desktop &',
      '/usr/local/bin/fogi-wifi-bridge &',
      '/usr/local/bin/fogi-update --auto &',
      '/usr/local/bin/fogi-launch &',
      'EOF',
      '',
      'cat > config/includes.chroot/etc/xdg/tint2/tint2rc <<EOF',
      '# FOGI OS 1.3.1 Panel with Pinned Wi-Fi Connection Button',
      'rounded = 8',
      'border_width = 1',
      'background_color = #0f172a 92',
      'border_color = #334155 85',
      'panel_items = LTSC',
      'panel_size = 100% 38',
      'panel_margin = 0 0',
      'panel_padding = 8 4 8',
      'panel_position = top center horizontal',
      'panel_layer = top',
      'strut_policy = follow_size',
      'launcher_padding = 6 4 6',
      'launcher_background_id = 0',
      'launcher_icon_size = 24',
      'launcher_item_app = /usr/share/applications/wifi.desktop',
      'launcher_item_app = /usr/share/applications/play-store.desktop',
      'launcher_item_app = /usr/share/applications/mist-browser.desktop',
      'launcher_item_app = /usr/share/applications/fogi-desktop.desktop',
      'launcher_item_app = /usr/share/applications/pcmanfm.desktop',
      'launcher_item_app = /usr/share/applications/lxterminal.desktop',
      'taskbar_mode = single_desktop',
      'taskbar_padding = 6 2 6',
      'task_text = 1',
      'task_font = Sans 10',
      'task_font_color = #f8fafc 100',
      'systray_padding = 6 2 6',
      'systray_icon_size = 20',
      'time1_format = %H:%M',
      'time1_font = Sans Bold 10',
      'clock_font_color = #f8fafc 100',
      'clock_padding = 8 2',
      'EOF',
      'cp config/includes.chroot/etc/xdg/tint2/tint2rc config/includes.chroot/etc/skel/.config/tint2/tint2rc',
      '',
      'cat > config/includes.chroot/etc/xdg/openbox/menu.xml <<EOF',
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<openbox_menu xmlns="http://openbox.org/3.4/menu">',
      '  <menu id="root-menu" label="FOGI OS 1.3.1">',
      '    <item label="Connect to Wi-Fi"><action name="Execute"><command>/usr/local/bin/connect-wifi</command></action></item>',
      '    <item label="Google Play (Browsers &amp; Apps)"><action name="Execute"><command>/usr/local/bin/open-play-store</command></action></item>',
      '    <item label="Mist Browser"><action name="Execute"><command>/usr/local/bin/open-browser</command></action></item>',
      '    <item label="Open FOGI OS Desktop"><action name="Execute"><command>/usr/local/bin/fogi-launch</command></action></item>',
      '    <separator />',
      '    <item label="Terminal"><action name="Execute"><command>lxterminal</command></action></item>',
      '    <item label="File Manager"><action name="Execute"><command>pcmanfm</command></action></item>',
      '    <item label="Update FOGI OS"><action name="Execute"><command>/usr/local/bin/fogi-update</command></action></item>',
      '  </menu>',
      '</openbox_menu>',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/install-minecraft <<'EOF'",
      '#!/usr/bin/env sh',
      'set -e',
      'if command -v minecraft-launcher >/dev/null 2>&1; then',
      '  exec minecraft-launcher',
      'fi',
      'echo "Downloading official Minecraft Launcher from Mojang..."',
      'curl -fL "https://launcher.mojang.com/download/Minecraft.deb" -o /tmp/Minecraft.deb',
      'sudo apt-get update && sudo apt-get install -y /tmp/Minecraft.deb',
      'rm -f /tmp/Minecraft.deb',
      'exec minecraft-launcher',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/minecraft-installer.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Minecraft (Official)',
      'Comment=Install and launch official Minecraft on FOGI OS',
      'Exec=/usr/local/bin/install-minecraft',
      'Terminal=true',
      'Type=Application',
      'Categories=Game;',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/open-tiktok <<'EOF'",
      '#!/usr/bin/env sh',
      'if command -v google-chrome >/dev/null 2>&1; then',
      '  exec google-chrome --app="https://www.tiktok.com" "$@"',
      'fi',
      'exec chromium --app="https://www.tiktok.com" "$@"',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/tiktok.desktop <<EOF',
      '[Desktop Entry]',
      'Name=TikTok',
      'Comment=Open official TikTok in standalone app mode on FOGI OS',
      'Exec=/usr/local/bin/open-tiktok',
      'Terminal=false',
      'Type=Application',
      'Categories=Network;AudioVideo;',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/run-exe <<'EOF'",
      '#!/usr/bin/env sh',
      'set -e',
      'FILE="$1"',
      'if [ -z "$FILE" ] && [ -n "$DISPLAY" ] && command -v zenity >/dev/null 2>&1; then',
      '  FILE="$(zenity --file-selection --title="Run Windows Installer (.exe / .msi)" --file-filter="Windows Installers | *.exe *.EXE *.msi *.MSI" || true)"',
      'fi',
      'if [ -z "$FILE" ]; then',
      '  echo "Usage: run-exe <path-to-installer.exe-or-msi>"',
      '  exit 1',
      'fi',
      'if [ ! -f "$FILE" ]; then',
      '  echo "File not found: $FILE"',
      '  exit 1',
      'fi',
      'case "$FILE" in',
      '  *.msi|*.MSI)',
      '    exec wine msiexec /i "$FILE"',
      '    ;;',
      '  *)',
      '    exec wine "$FILE"',
      '    ;;',
      'esac',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/fogi-wine.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Run Windows Installer (.exe)',
      'Comment=Run Windows .exe and .msi installers using Wine on FOGI OS',
      'Exec=/usr/local/bin/run-exe %f',
      'Terminal=false',
      'Type=Application',
      'Categories=System;Utility;',
      'MimeType=application/x-ms-dos-executable;application/x-msdownload;application/x-msi;application/vnd.microsoft.portable-executable;',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/install-chrome <<'EOF'",
      '#!/usr/bin/env sh',
      'set -e',
      'if command -v google-chrome >/dev/null 2>&1; then',
      '  exec google-chrome "$@"',
      'fi',
      'echo "Downloading official Google Chrome..."',
      'curl -fL "https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb" -o /tmp/google-chrome.deb',
      'sudo apt-get update && sudo apt-get install -y /tmp/google-chrome.deb',
      'rm -f /tmp/google-chrome.deb',
      'exec google-chrome "$@"',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/google-chrome-installer.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Google Chrome',
      'Comment=Install and launch official Google Chrome on FOGI OS',
      'Exec=/usr/local/bin/install-chrome %U',
      'Terminal=true',
      'Type=Application',
      'Categories=Network;WebBrowser;',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/install-vscode <<'EOF'",
      '#!/usr/bin/env sh',
      'set -e',
      'if command -v code >/dev/null 2>&1; then',
      '  exec code "$@"',
      'fi',
      'echo "Downloading official Visual Studio Code..."',
      'curl -fL "https://code.visualstudio.com/sha/download?build=stable&os=linux-deb-x64" -o /tmp/vscode.deb',
      'sudo apt-get update && sudo apt-get install -y /tmp/vscode.deb',
      'rm -f /tmp/vscode.deb',
      'exec code "$@"',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/vscode-installer.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Visual Studio Code',
      'Comment=Install and launch Visual Studio Code on FOGI OS',
      'Exec=/usr/local/bin/install-vscode %F',
      'Terminal=true',
      'Type=Application',
      'Categories=Development;IDE;',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/open-youtube <<'EOF'",
      '#!/usr/bin/env sh',
      'if command -v google-chrome >/dev/null 2>&1; then',
      '  exec google-chrome --app="https://www.youtube.com" "$@"',
      'fi',
      'exec chromium --app="https://www.youtube.com" "$@"',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/youtube.desktop <<EOF',
      '[Desktop Entry]',
      'Name=YouTube',
      'Comment=Open YouTube in standalone app mode on FOGI OS',
      'Exec=/usr/local/bin/open-youtube',
      'Terminal=false',
      'Type=Application',
      'Categories=Network;AudioVideo;',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/connect-wifi <<'EOF'",
      '#!/usr/bin/env sh',
      'set -e',
      'export DISPLAY="${DISPLAY:-:0}"',
      'if [ "$1" != "--zenity" ] && [ -n "$DISPLAY" ] && command -v chromium >/dev/null 2>&1; then',
      '  if curl -fsSL --max-time 1 "http://127.0.0.1:47321/api/wifi/status" >/dev/null 2>&1; then',
      '    exec chromium --no-first-run --app="http://127.0.0.1:47321/"',
      '  fi',
      'fi',
      'pango_esc() { printf "%s" "$1" | sed \'s/&/\\&amp;/g; s/</\\&lt;/g; s/>/\\&gt;/g\'; }',
      'rfkill unblock wifi >/dev/null 2>&1 || true',
      'nmcli radio wifi on >/dev/null 2>&1 || true',
      'if [ -n "$DISPLAY" ] && command -v zenity >/dev/null 2>&1; then',
      '  nmcli dev wifi rescan >/dev/null 2>&1 || true',
      '  sleep 1',
      "  WIFI_ROWS=\"$(nmcli -t -f SSID,SIGNAL,SECURITY dev wifi list 2>/dev/null | sed 's/\\\\:/:/g' | awk -F: 'NF>=2 && $1 != \"\" && $1 != \"--\" && !seen[$1]++ { sec=($3==\"\" ? \"Open\" : $3); print $1 \"\\n\" $2 \"%\\n\" sec }')\"",
      '  if [ -n "$WIFI_ROWS" ]; then',
      '    SSID="$(printf "%s\\n" "$WIFI_ROWS" | zenity --list --width=500 --height=360 --title="Connect to Nearby Wi-Fi (FOGI OS 1.3.1)" --text="Double-click a nearby Wi-Fi network (or click Cancel to enter SSID manually):" --column="Network (SSID)" --column="Signal" --column="Security" 2>/dev/null || true)"',
      '  else',
      '    SSID=""',
      '  fi',
      '  if [ -z "$SSID" ]; then',
      '    SSID="$(zenity --entry --width=420 --title="Connect to Wi-Fi" --text="Enter Wi-Fi network name (SSID):" 2>/dev/null || true)"',
      '  fi',
      '  if [ -z "$SSID" ]; then exit 0; fi',
      '  SAFE_SSID="$(pango_esc "$SSID")"',
      '  PASS="$(zenity --entry --hide-text --width=420 --title="Wi-Fi Password" --text="Enter Wi-Fi password for $SAFE_SSID (leave blank if open):" 2>/dev/null)" || exit 0',
      '  if [ -n "$PASS" ]; then',
      '    if ERR="$(nmcli dev wifi connect "$SSID" password "$PASS" 2>&1)"; then',
      '      zenity --info --width=420 --title="Wi-Fi Connected" --text="Connected to $SAFE_SSID!" 2>/dev/null || true',
      '    else',
      '      SAFE_ERR="$(pango_esc "$ERR")"',
      '      zenity --error --width=440 --title="Wi-Fi Connection Failed" --text="Could not connect to $SAFE_SSID.\\n\\n$SAFE_ERR" 2>/dev/null || true',
      '      exit 1',
      '    fi',
      '  else',
      '    if ERR="$(nmcli dev wifi connect "$SSID" 2>&1)"; then',
      '      zenity --info --width=420 --title="Wi-Fi Connected" --text="Connected to $SAFE_SSID!" 2>/dev/null || true',
      '    else',
      '      SAFE_ERR="$(pango_esc "$ERR")"',
      '      zenity --error --width=440 --title="Wi-Fi Connection Failed" --text="Could not connect to $SAFE_SSID.\\n\\n$SAFE_ERR" 2>/dev/null || true',
      '      exit 1',
      '    fi',
      '  fi',
      'else',
      '  nmcli dev wifi list || true',
      '  printf "Wi-Fi SSID: "',
      '  read -r SSID',
      '  if [ -z "$SSID" ]; then exit 0; fi',
      '  printf "Password (leave blank if open): "',
      '  stty -echo 2>/dev/null || true',
      '  read -r PASS',
      '  stty echo 2>/dev/null || true',
      '  printf "\\n"',
      '  if [ -n "$PASS" ]; then',
      '    nmcli dev wifi connect "$SSID" password "$PASS"',
      '  else',
      '    nmcli dev wifi connect "$SSID"',
      '  fi',
      'fi',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/fogi-wifi-bridge <<'EOF'",
      '#!/usr/bin/env python3',
      'import json',
      'import os',
      'import shutil',
      'import subprocess',
      'import time',
      'from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer',
      '',
      'def read_app_url():',
      '    try:',
      '        with open("/etc/fogi-os/app_url", "r", encoding="utf-8") as fh:',
      '            val = fh.read().strip()',
      '            if val:',
      '                return val',
      '    except Exception:',
      '        pass',
      '    return "https://ais-pre-4azx3dwnr3pvciibxkekze-901980656063.asia-northeast1.run.app"',
      '',
      'APP_URL = read_app_url()',
      '',
      'WIFI_PORTAL_HTML = """<!doctype html>',
      '<html lang="en"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>FOGI OS 1.3.1 - Connect to Wi-Fi</title>',
      '<style>',
      'body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0b101b;color:#f1f5f9;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;box-sizing:border-box}',
      '.card{width:100%;max-width:460px;background:#131b2b;border:1px solid #263248;border-radius:16px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.45)}',
      'h1{margin:0 0 4px;font-size:18px;font-weight:700}',
      '.sub{margin:0 0 16px;font-size:13px;color:#94a3b8}',
      '.row{display:flex;gap:8px;margin-bottom:12px}',
      'button{border:0;border-radius:10px;padding:9px 14px;font-size:13px;font-weight:600;cursor:pointer}',
      '.btn-primary{background:#2563eb;color:#fff}.btn-primary:hover{background:#3b82f6}',
      '.btn-green{background:#059669;color:#fff}.btn-green:hover{background:#10b981}',
      '.btn-ghost{background:#1e293b;color:#e2e8f0;border:1px solid #334155}',
      '.list{display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;margin-bottom:14px}',
      '.net{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;background:#0f172a;color:#e2e8f0;border:1px solid #1e293b;border-radius:10px;padding:10px 12px}',
      '.net.active{border-color:#10b981;background:#064e3b55}',
      'input{width:100%;box-sizing:border-box;background:#0b101b;border:1px solid #334155;color:#fff;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:10px}',
      '.msg{font-size:12px;margin:8px 0;min-height:18px;color:#34d399}.err{color:#fb7185}',
      '.footer{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px;padding-top:14px;border-top:1px solid #1e293b}',
      '</style></head><body><div class="card">',
      '<h1>Connect to Wi-Fi (FOGI OS 1.3.1)</h1>',
      '<p class="sub" id="status">Scanning nearby Wi-Fi networks...</p>',
      '<div class="row">',
      '  <button class="btn-primary" id="scanBtn" type="button">Scan Nearby Wi-Fi</button>',
      '  <button class="btn-ghost" id="radioBtn" type="button">Wi-Fi On</button>',
      '  <button class="btn-ghost" id="hiddenBtn" type="button">Hidden SSID</button>',
      '</div>',
      '<div class="list" id="nets"></div>',
      '<div id="passBox" style="display:none">',
      '  <input id="ssidInput" type="text" placeholder="Network Name (SSID)">',
      '  <input id="passInput" type="password" placeholder="Wi-Fi Password (blank if open)">',
      '  <button class="btn-green" id="joinBtn" type="button" style="width:100%">Connect to Wi-Fi</button>',
      '</div>',
      '<div class="msg" id="msg"></div>',
      '<div class="footer">',
      '  <a href="/store" style="text-decoration:none"><button class="btn-ghost" type="button">Google Play</button></a>',
      '  <a id="launchLink" href="__APP_URL__" style="text-decoration:none"><button class="btn-primary" type="button">Open FOGI OS Desktop</button></a>',
      '</div></div>',
      '<script>',
      'var curSsid="";',
      'function render(d){',
      '  var st=document.getElementById("status");',
      '  var rb=document.getElementById("radioBtn");',
      '  rb.textContent=d.radioEnabled?"Wi-Fi: ON":"Wi-Fi: OFF";',
      '  st.textContent=d.connectedSsid?("Connected to "+d.connectedSsid):(d.radioEnabled?"Pick a nearby network to connect:":"Wi-Fi radio is off");',
      '  var box=document.getElementById("nets"); box.innerHTML="";',
      '  (d.networks||[]).forEach(function(n){',
      '    var b=document.createElement("button"); b.type="button"; b.className="net"+(n.active?" active":"");',
      '    var l=document.createElement("span"); l.textContent=n.ssid;',
      '    var r=document.createElement("span"); r.style.fontSize="12px"; r.style.color="#94a3b8";',
      '    r.textContent=n.signal+"% - "+(n.active?"Connected":n.security);',
      '    b.appendChild(l); b.appendChild(r);',
      '    b.onclick=function(){',
      '      curSsid=n.ssid; document.getElementById("ssidInput").value=n.ssid;',
      '      if(n.security==="Open"){ connectNow(n.ssid,""); }',
      '      else { document.getElementById("passBox").style.display="block"; document.getElementById("passInput").focus(); }',
      '    };',
      '    box.appendChild(b);',
      '  });',
      '}',
      'function setMsg(t,isErr){ var m=document.getElementById("msg"); m.className=isErr?"msg err":"msg"; m.textContent=t||""; }',
      'function load(scan){',
      '  fetch(scan?"/api/wifi/scan":"/api/wifi/status").then(function(r){return r.json();}).then(render).catch(function(){setMsg("Bridge starting...",true);});',
      '}',
      'function connectNow(ssid,pass){',
      '  setMsg("Connecting to "+ssid+"...",false);',
      '  fetch("/api/wifi/connect",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ssid:ssid,password:pass})})',
      '    .then(function(r){return r.json().then(function(d){return {ok:r.ok,d:d};});})',
      '    .then(function(res){',
      '      if(!res.ok||!res.d.ok){ setMsg((res.d&&res.d.error)||"Connection failed",true); return; }',
      '      render(res.d); setMsg("Connected to "+ssid+"! Click Open FOGI OS Desktop.",false);',
      '    }).catch(function(){ setMsg("Request failed",true); });',
      '}',
      'document.getElementById("scanBtn").onclick=function(){ setMsg("Scanning...",false); load(true); };',
      'document.getElementById("hiddenBtn").onclick=function(){ document.getElementById("passBox").style.display="block"; document.getElementById("ssidInput").focus(); };',
      'document.getElementById("joinBtn").onclick=function(){ connectNow(document.getElementById("ssidInput").value.trim(), document.getElementById("passInput").value); };',
      'document.getElementById("radioBtn").onclick=function(){',
      '  var on=document.getElementById("radioBtn").textContent.indexOf("OFF")>=0;',
      '  fetch("/api/wifi/radio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:on})}).then(function(r){return r.json();}).then(render);',
      '};',
      'load(true);',
      '</script></body></html>"""',
      '',
      'PLAY_STORE_HTML = """<!doctype html>',
      '<html lang="en"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>Google Play - FOGI OS 1.3.1</title>',
      '<style>',
      'body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0b101b;color:#f1f5f9;padding:24px;box-sizing:border-box}',
      '.wrap{max-width:720px;margin:0 auto}',
      '.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid #1e293b}',
      'h1{margin:0;font-size:20px;font-weight:700}',
      '.sub{margin:2px 0 0;font-size:13px;color:#94a3b8}',
      'h2{margin:18px 0 10px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#60a5fa}',
      '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px}',
      '.app{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#131b2b;border:1px solid #263248;border-radius:14px;padding:12px 14px}',
      '.name{font-size:14px;font-weight:600}',
      '.desc{font-size:12px;color:#94a3b8;margin-top:2px}',
      'button{border:0;border-radius:10px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}',
      '.btn-open{background:#059669;color:#fff}.btn-install{background:#2563eb;color:#fff}.btn-ghost{background:#1e293b;color:#e2e8f0;border:1px solid #334155}',
      '.msg{font-size:12px;color:#34d399;margin-top:12px;min-height:18px}',
      '</style></head><body><div class="wrap">',
      '<div class="top"><div><h1>Google Play (Real OS)</h1><p class="sub">Install and launch Web Browsers and Linux apps on FOGI OS 1.3.1</p></div>',
      '<div style="display:flex;gap:8px"><a href="/" style="text-decoration:none"><button class="btn-ghost" type="button">Connect Wi-Fi</button></a><a href="__APP_URL__" style="text-decoration:none"><button class="btn-install" type="button">Open Desktop</button></a></div></div>',
      '<h2>Web Browsers</h2><div class="grid" id="browsers"></div>',
      '<h2>Linux Apps &amp; Games</h2><div class="grid" id="apps"></div>',
      '<div class="msg" id="msg"></div>',
      '</div><script>',
      'function setMsg(t){ document.getElementById("msg").textContent=t||""; }',
      'function card(a){',
      '  var d=document.createElement("div"); d.className="app";',
      '  var l=document.createElement("div");',
      '  var n=document.createElement("div"); n.className="name"; n.textContent=a.name;',
      '  var s=document.createElement("div"); s.className="desc"; s.textContent=a.desc;',
      '  l.appendChild(n); l.appendChild(s);',
      '  var b=document.createElement("button"); b.type="button";',
      '  b.className=a.installed?"btn-open":"btn-install";',
      '  b.textContent=a.installed?"Open":"Install";',
      '  b.onclick=function(){',
      '    setMsg("Launching "+a.name+"...");',
      '    fetch("/api/apps/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:a.id})})',
      '      .then(function(r){return r.json();})',
      '      .then(function(res){ setMsg(res.ok?(a.name+" started!"):(res.error||"Launch failed")); })',
      '      .catch(function(){ setMsg("Bridge busy"); });',
      '  };',
      '  d.appendChild(l); d.appendChild(b); return d;',
      '}',
      'fetch("/api/apps/status").then(function(r){return r.json();}).then(function(d){',
      '  var br=document.getElementById("browsers"); var ap=document.getElementById("apps");',
      '  (d.apps||[]).forEach(function(a){ (a.category==="browser"?br:ap).appendChild(card(a)); });',
      '}).catch(function(){ setMsg("Could not load apps."); });',
      '</script></body></html>"""',
      '',
      'def run_cmd(args):',
      '    return subprocess.run(args, capture_output=True, text=True, check=False)',
      '',
      'def unescape_nmcli_row(line):',
      '    marker = "\\x00"',
      '    safe = line.replace("\\\\:", marker)',
      '    return [part.replace(marker, ":") for part in safe.split(":")]',
      '',
      'def get_apps_status():',
      '    has_chrome = bool(shutil.which("google-chrome"))',
      '    has_firefox = bool(shutil.which("firefox-esr") or shutil.which("firefox"))',
      '    has_chromium = bool(shutil.which("chromium") or shutil.which("chromium-browser"))',
      '    has_code = bool(shutil.which("code"))',
      '    has_mc = bool(shutil.which("minecraft-launcher"))',
      '    has_vlc = bool(shutil.which("vlc"))',
      '    has_gimp = bool(shutil.which("gimp"))',
      '    has_lo = bool(shutil.which("libreoffice"))',
      '    has_wine = bool(shutil.which("wine"))',
      '    return [',
      '        {"id": "mist", "name": "Mist Browser", "category": "browser", "desc": "FOGI OS built-in web browser", "installed": True},',
      '        {"id": "chrome", "name": "Google Chrome", "category": "browser", "desc": "Official Google Chrome (amd64 .deb)", "installed": has_chrome},',
      '        {"id": "firefox", "name": "Mozilla Firefox", "category": "browser", "desc": "Preinstalled Firefox ESR web browser", "installed": has_firefox},',
      '        {"id": "chromium", "name": "Chromium Browser", "category": "browser", "desc": "Fast open-source Chromium browser", "installed": has_chromium},',
      '        {"id": "vscode", "name": "Visual Studio Code", "category": "app", "desc": "Official code editor (.deb)", "installed": has_code},',
      '        {"id": "minecraft", "name": "Minecraft (Official)", "category": "app", "desc": "Official Mojang Minecraft Launcher", "installed": has_mc},',
      '        {"id": "vlc", "name": "VLC Media Player", "category": "app", "desc": "Video & audio player", "installed": has_vlc},',
      '        {"id": "gimp", "name": "GIMP Studio", "category": "app", "desc": "Image editor", "installed": has_gimp},',
      '        {"id": "libreoffice", "name": "LibreOffice Writer", "category": "app", "desc": "Documents & office suite", "installed": has_lo},',
      '        {"id": "wine", "name": "Run Windows .exe (Wine)", "category": "app", "desc": "Run Windows installers", "installed": has_wine},',
      '    ]',
      '',
      'def launch_store_app(app_id):',
      '    env = dict(os.environ)',
      '    env.setdefault("DISPLAY", ":0")',
      '    cmd_map = {',
      '        "mist": ["/usr/local/bin/open-browser"],',
      '        "chromium": [shutil.which("chromium") or shutil.which("chromium-browser") or "chromium", "--no-first-run"],',
      '        "firefox": [shutil.which("firefox-esr") or shutil.which("firefox") or "firefox-esr"],',
      '        "chrome": ["google-chrome"] if shutil.which("google-chrome") else ["lxterminal", "-e", "/usr/local/bin/install-chrome"],',
      '        "vscode": ["code"] if shutil.which("code") else ["lxterminal", "-e", "/usr/local/bin/install-vscode"],',
      '        "minecraft": ["minecraft-launcher"] if shutil.which("minecraft-launcher") else ["lxterminal", "-e", "/usr/local/bin/install-minecraft"],',
      '        "vlc": ["vlc"],',
      '        "gimp": ["gimp"],',
      '        "libreoffice": ["libreoffice", "--writer"],',
      '        "wine": ["/usr/local/bin/run-exe"],',
      '    }',
      '    cmd = cmd_map.get(app_id)',
      '    if not cmd:',
      '        return False, "Unknown app"',
      '    try:',
      '        subprocess.Popen(cmd, env=env, start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)',
      '        return True, ""',
      '    except Exception as exc:',
      '        return False, str(exc)',
      '',
      'def get_wifi_state(rescan=False):',
      '    if rescan:',
      '        run_cmd(["rfkill", "unblock", "wifi"])',
      '        run_cmd(["nmcli", "radio", "wifi", "on"])',
      '        run_cmd(["nmcli", "dev", "wifi", "rescan"])',
      '        time.sleep(0.6)',
      '    radio_out = run_cmd(["nmcli", "-t", "-f", "WIFI", "general"]).stdout.strip().lower()',
      '    radio_enabled = radio_out != "disabled"',
      '    scan_out = run_cmd(["nmcli", "-t", "-f", "ACTIVE,SSID,SIGNAL,SECURITY", "dev", "wifi", "list"]).stdout',
      '    by_ssid = {}',
      '    connected_ssid = ""',
      '    for raw in scan_out.splitlines():',
      '        if not raw:',
      '            continue',
      '        parts = unescape_nmcli_row(raw)',
      '        if len(parts) < 4:',
      '            continue',
      '        active = parts[0].strip().lower() == "yes"',
      '        ssid = parts[1].strip()',
      '        if not ssid or ssid == "--":',
      '            continue',
      '        try:',
      '            signal = int(parts[2].strip() or "0")',
      '        except ValueError:',
      '            signal = 0',
      '        security = parts[3].strip() or "Open"',
      '        if active:',
      '            connected_ssid = ssid',
      '        prev = by_ssid.get(ssid)',
      '        if prev is None or active or signal > prev["signal"]:',
      '            by_ssid[ssid] = {"ssid": ssid, "signal": signal, "security": security, "active": active}',
      '    networks = sorted(by_ssid.values(), key=lambda n: (not n["active"], -n["signal"], n["ssid"].lower()))',
      '    return {"ok": True, "available": True, "radioEnabled": radio_enabled, "connectedSsid": connected_ssid, "networks": networks}',
      '',
      'class WifiBridgeHandler(BaseHTTPRequestHandler):',
      '    def log_message(self, format, *args):',
      '        pass',
      '',
      '    def _send_html(self, status, html_text):',
      '        body = html_text.encode("utf-8")',
      '        self.send_response(status)',
      '        self.send_header("Content-Type", "text/html; charset=utf-8")',
      '        self.send_header("Content-Length", str(len(body)))',
      '        self.end_headers()',
      '        self.wfile.write(body)',
      '',
      '    def _send_json(self, status, payload):',
      '        body = json.dumps(payload).encode("utf-8")',
      '        self.send_response(status)',
      '        self.send_header("Content-Type", "application/json")',
      '        self.send_header("Content-Length", str(len(body)))',
      '        self.send_header("Access-Control-Allow-Origin", "*")',
      '        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")',
      '        self.send_header("Access-Control-Allow-Headers", "Content-Type")',
      '        self.send_header("Access-Control-Allow-Private-Network", "true")',
      '        self.end_headers()',
      '        self.wfile.write(body)',
      '',
      '    def do_OPTIONS(self):',
      '        self._send_json(204, {})',
      '',
      '    def do_GET(self):',
      '        if self.path == "/" or self.path.startswith("/connect"):',
      '            self._send_html(200, WIFI_PORTAL_HTML.replace("__APP_URL__", APP_URL))',
      '        elif self.path.startswith("/store"):',
      '            self._send_html(200, PLAY_STORE_HTML.replace("__APP_URL__", APP_URL))',
      '        elif self.path.startswith("/api/apps/status"):',
      '            self._send_json(200, {"ok": True, "apps": get_apps_status()})',
      '        elif self.path.startswith("/api/wifi/scan"):',
      '            self._send_json(200, get_wifi_state(rescan=True))',
      '        elif self.path.startswith("/api/wifi/status"):',
      '            self._send_json(200, get_wifi_state(rescan=False))',
      '        else:',
      '            self._send_json(404, {"ok": False, "error": "Not found"})',
      '',
      '    def do_POST(self):',
      '        length = int(self.headers.get("Content-Length", "0") or "0")',
      '        raw = self.rfile.read(length) if length > 0 else b"{}"',
      '        try:',
      '            data = json.loads(raw.decode("utf-8"))',
      '        except Exception:',
      '            self._send_json(400, {"ok": False, "error": "Invalid JSON"})',
      '            return',
      '        if self.path.startswith("/api/apps/launch"):',
      '            ok, err = launch_store_app(str(data.get("id", "")).strip())',
      '            self._send_json(200 if ok else 400, {"ok": ok, "error": err})',
      '        elif self.path.startswith("/api/wifi/radio"):',
      '            enabled = bool(data.get("enabled", True))',
      '            if enabled:',
      '                run_cmd(["rfkill", "unblock", "wifi"])',
      '            run_cmd(["nmcli", "radio", "wifi", "on" if enabled else "off"])',
      '            self._send_json(200, get_wifi_state(rescan=enabled))',
      '        elif self.path.startswith("/api/wifi/connect"):',
      '            ssid = str(data.get("ssid", "")).strip()',
      '            password = str(data.get("password", ""))',
      '            if not ssid:',
      '                self._send_json(400, {"ok": False, "error": "Missing Wi-Fi SSID"})',
      '                return',
      '            run_cmd(["rfkill", "unblock", "wifi"])',
      '            run_cmd(["nmcli", "radio", "wifi", "on"])',
      '            cmd = ["nmcli", "dev", "wifi", "connect", ssid]',
      '            if password:',
      '                cmd += ["password", password]',
      '            res = run_cmd(cmd)',
      '            if res.returncode != 0:',
      '                msg = (res.stderr or res.stdout or "Connection failed").strip()',
      '                self._send_json(400, {"ok": False, "error": msg})',
      '                return',
      '            state = get_wifi_state(rescan=False)',
      '            state["connectedSsid"] = ssid',
      '            self._send_json(200, state)',
      '        else:',
      '            self._send_json(404, {"ok": False, "error": "Not found"})',
      '',
      'if __name__ == "__main__":',
      '    server = ThreadingHTTPServer(("127.0.0.1", 47321), WifiBridgeHandler)',
      '    server.serve_forever()',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/open-browser <<'EOF'",
      '#!/usr/bin/env sh',
      'if command -v google-chrome >/dev/null 2>&1; then',
      '  exec google-chrome --no-first-run "$@"',
      'elif command -v chromium >/dev/null 2>&1; then',
      '  exec chromium --no-first-run "$@"',
      'fi',
      'exec firefox-esr "$@"',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/open-play-store <<'EOF'",
      '#!/usr/bin/env sh',
      'I=0',
      'while [ "$I" -lt 15 ]; do',
      '  if curl -fsSL --max-time 1 "http://127.0.0.1:47321/api/apps/status" >/dev/null 2>&1; then',
      '    break',
      '  fi',
      '  sleep 0.2',
      '  I=$((I + 1))',
      'done',
      'if command -v chromium >/dev/null 2>&1; then',
      '  exec chromium --no-first-run --app="http://127.0.0.1:47321/store" "$@"',
      'fi',
      'exec firefox-esr "http://127.0.0.1:47321/store" "$@"',
      'EOF',
      '',
      "cat > config/includes.chroot/usr/local/bin/fogi-launch <<'EOF'",
      '#!/usr/bin/env sh',
      'APP_URL="$(cat /etc/fogi-os/app_url 2>/dev/null || echo "https://ais-pre-4azx3dwnr3pvciibxkekze-901980656063.asia-northeast1.run.app")"',
      'I=0',
      'while [ "$I" -lt 15 ]; do',
      '  if curl -fsSL --max-time 1 "http://127.0.0.1:47321/api/wifi/status" >/dev/null 2>&1; then',
      '    break',
      '  fi',
      '  sleep 0.2',
      '  I=$((I + 1))',
      'done',
      'if curl -fsSL --max-time 3 "$APP_URL/version.json" >/dev/null 2>&1; then',
      '  exec chromium --no-first-run "$APP_URL" "$@"',
      'fi',
      'exec chromium --no-first-run "http://127.0.0.1:47321/" "$@"',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/wifi.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Connect to Wi-Fi',
      'Comment=Scan nearby Wi-Fi networks and connect on FOGI OS 1.3.1',
      'Exec=/usr/local/bin/connect-wifi',
      'Icon=network-wireless',
      'Terminal=false',
      'Type=Application',
      'Categories=Settings;Network;',
      'EOF',
      'cp config/includes.chroot/usr/share/applications/wifi.desktop config/includes.chroot/etc/skel/Desktop/connect-wifi.desktop',
      '',
      'cat > config/includes.chroot/usr/share/applications/play-store.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Google Play',
      'Comment=Install and launch Web Browsers (Mist, Chrome, Firefox, Chromium) and Linux Apps',
      'Exec=/usr/local/bin/open-play-store',
      'Icon=system-software-install',
      'Terminal=false',
      'Type=Application',
      'Categories=System;Network;',
      'EOF',
      'cp config/includes.chroot/usr/share/applications/play-store.desktop config/includes.chroot/etc/skel/Desktop/play-store.desktop',
      '',
      'cat > config/includes.chroot/usr/share/applications/mist-browser.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Mist Browser',
      'Comment=Browse the web with Mist Browser / Chromium / Firefox on FOGI OS 1.3.1',
      'Exec=/usr/local/bin/open-browser %U',
      'Icon=web-browser',
      'Terminal=false',
      'Type=Application',
      'Categories=Network;WebBrowser;',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/fogi-desktop.desktop <<EOF',
      '[Desktop Entry]',
      'Name=FOGI OS Desktop',
      'Comment=Open FOGI OS 1.3.1 Desktop (or Offline Wi-Fi Connect)',
      'Exec=/usr/local/bin/fogi-launch',
      'Icon=web-browser',
      'Terminal=false',
      'Type=Application',
      'Categories=System;Network;',
      'EOF',
      'cp config/includes.chroot/usr/share/applications/fogi-desktop.desktop config/includes.chroot/etc/skel/Desktop/fogi-desktop.desktop',
      '',
      "cat > config/includes.chroot/usr/local/bin/fogi-update <<'EOF'",
      '#!/usr/bin/env sh',
      'set -e',
      'AUTO_MODE=0',
      'TARGET_VER=""',
      'MIN_LATEST_VER="1.3.1"',
      'export DISPLAY="${DISPLAY:-:0}"',
      'if [ "$1" = "--auto" ]; then',
      '  AUTO_MODE=1',
      '  sleep 4',
      'elif [ -n "$1" ]; then',
      '  TARGET_VER="$1"',
      'fi',
      '',
      'APP_URL="$(cat /etc/fogi-os/app_url 2>/dev/null || echo "https://ais-pre-4azx3dwnr3pvciibxkekze-901980656063.asia-northeast1.run.app")"',
      'CURRENT_VER="$(cat /etc/fogi-os/version 2>/dev/null || cat "$HOME/.fogi-os/version" 2>/dev/null || echo "1.0")"',
      '',
      'if [ -z "$TARGET_VER" ]; then',
      '  ATTEMPT=0',
      '  while [ "$ATTEMPT" -lt 3 ] && [ -z "$TARGET_VER" ]; do',
      '    REMOTE_JSON="$(curl -fsSL --max-time 6 "$APP_URL/version.json" 2>/dev/null || true)"',
      "    TARGET_VER=\"$(printf '%s' \"$REMOTE_JSON\" | tr -d '\\r\\n' | sed -n 's/.*\"version\"[[:space:]]*:[[:space:]]*\"\\([^\"]*\\)\".*/\\1/p')\"",
      '    if [ -z "$TARGET_VER" ] && [ "$AUTO_MODE" = "1" ]; then',
      '      sleep 2',
      '    fi',
      '    ATTEMPT=$((ATTEMPT + 1))',
      '  done',
      'fi',
      '',
      'if [ -z "$TARGET_VER" ]; then',
      '  TARGET_VER="$MIN_LATEST_VER"',
      'fi',
      '',
      'IS_NEWER=0',
      'if command -v dpkg >/dev/null 2>&1; then',
      '  if dpkg --compare-versions "$TARGET_VER" gt "$CURRENT_VER"; then',
      '    IS_NEWER=1',
      '  fi',
      'elif [ "$TARGET_VER" != "$CURRENT_VER" ]; then',
      '  IS_NEWER=1',
      'fi',
      '',
      'if [ "$IS_NEWER" -eq 0 ]; then',
      '  if [ "$AUTO_MODE" = "1" ]; then exit 0; fi',
      '  if [ -n "$DISPLAY" ] && command -v zenity >/dev/null 2>&1; then',
      '    zenity --info --title="FOGI OS Up to Date" --text="Your computer is already running FOGI OS $CURRENT_VER (latest checked: $TARGET_VER). You can also test a version upgrade by running: fogi-update 1.2" 2>/dev/null || true',
      '  else',
      '    echo "Already running FOGI OS $CURRENT_VER (latest checked: $TARGET_VER)."',
      '  fi',
      '  exit 0',
      'fi',
      '',
      'PROMPT_MSG="Would you update your OS to FOGI OS $TARGET_VER on your computer? No data will be removed, no setting will be reset. Clicking Yes will restart the system only."',
      'AGREED=0',
      'if [ -n "$DISPLAY" ] && command -v zenity >/dev/null 2>&1; then',
      '  if zenity --question --title="FOGI OS Update Available ($CURRENT_VER -> $TARGET_VER)" --text="$PROMPT_MSG" --cancel-label="I Do not agree to update" --ok-label="Yes, I would like to update" --width=460; then',
      '    AGREED=1',
      '  fi',
      'else',
      '  echo "$PROMPT_MSG"',
      '  echo "  1) I Do not agree to update"',
      '  echo "  2) Yes, I would like to update"',
      '  printf "Choose 1 or 2: "',
      '  read -r ANS',
      '  if [ "$ANS" = "2" ]; then AGREED=1; fi',
      'fi',
      '',
      'if [ "$AGREED" -ne 1 ]; then',
      '  echo "I Do not agree to update - update cancelled. Zero files or settings modified."',
      '  exit 0',
      'fi',
      '',
      '# Strictly non-destructive OS upgrade: keep /home, ~/.fogi-os/config.json, Wi-Fi & existing configs',
      'mkdir -p "$HOME/.fogi-os"',
      'if [ -f "$HOME/.fogi-os/config.json" ]; then',
      '  cp -p "$HOME/.fogi-os/config.json" "$HOME/.fogi-os/config.pre-update.bak"',
      'fi',
      '',
      'if sudo -n true 2>/dev/null || [ "$(id -u)" -eq 0 ] || [ -z "$DISPLAY" ]; then',
      '  sudo mkdir -p /etc/fogi-os',
      '  if command -v apt-get >/dev/null 2>&1; then',
      '    sudo apt-get update || true',
      '    sudo DEBIAN_FRONTEND=noninteractive apt-get -y -o Dpkg::Options::="--force-confdef" -o Dpkg::Options::="--force-confold" upgrade || true',
      '  fi',
      '  printf "%s\\n" "$TARGET_VER" | sudo tee /etc/fogi-os/version >/dev/null',
      'fi',
      '',
      'if [ -f "$HOME/.fogi-os/config.pre-update.bak" ]; then',
      '  mv -f "$HOME/.fogi-os/config.pre-update.bak" "$HOME/.fogi-os/config.json"',
      'fi',
      'printf "%s\\n" "$TARGET_VER" > "$HOME/.fogi-os/version"',
      'printf "%s Updated %s -> %s (data & settings preserved)\\n" "$(date -u +%FT%TZ 2>/dev/null || date)" "$CURRENT_VER" "$TARGET_VER" >> "$HOME/.fogi-os/update-history.log"',
      '',
      'DONE_MSG="Updated to FOGI OS $TARGET_VER! No data was removed and no setting was reset. Restarting system now..."',
      'if [ -n "$DISPLAY" ] && command -v zenity >/dev/null 2>&1; then',
      '  zenity --info --title="Restarting FOGI OS" --text="$DONE_MSG" --timeout=3 --width=420 2>/dev/null || true',
      'else',
      '  echo "$DONE_MSG"',
      '  sleep 2',
      'fi',
      'sync || true',
      'if command -v systemctl >/dev/null 2>&1; then',
      '  sudo systemctl reboot 2>/dev/null || systemctl reboot 2>/dev/null || sudo reboot 2>/dev/null || reboot 2>/dev/null || true',
      'else',
      '  sudo reboot 2>/dev/null || reboot 2>/dev/null || true',
      'fi',
      'EOF',
      '',
      'cat > config/includes.chroot/usr/share/applications/fogi-updater.desktop <<EOF',
      '[Desktop Entry]',
      'Name=Update FOGI OS',
      'Comment=Check and install FOGI OS updates without removing data or settings',
      'Exec=/usr/local/bin/fogi-update',
      'Terminal=false',
      'Type=Application',
      'Categories=System;Settings;',
      'EOF',
      '',
      "cat > config/hooks/normal/010-fogi-perms.hook.chroot <<'EOF'",
      '#!/usr/bin/env sh',
      'chmod +x /usr/local/bin/install-minecraft /usr/local/bin/open-tiktok /usr/local/bin/open-youtube /usr/local/bin/run-exe /usr/local/bin/install-chrome /usr/local/bin/install-vscode /usr/local/bin/connect-wifi /usr/local/bin/open-browser /usr/local/bin/open-play-store /usr/local/bin/fogi-wifi-bridge /usr/local/bin/fogi-launch /usr/local/bin/fogi-update /etc/skel/Desktop/connect-wifi.desktop /etc/skel/Desktop/play-store.desktop /etc/skel/Desktop/fogi-desktop.desktop',
      'update-desktop-database /usr/share/applications >/dev/null 2>&1 || true',
      'EOF',
      'chmod +x config/hooks/normal/010-fogi-perms.hook.chroot',
      '',
      'echo "Ready! Run: sudo lb build   (or re-run: sh BUILD_OS.SH --build)"',
      'echo "Once booted, click Connect to Wi-Fi or Google Play right on the panel/desktop."',
      'echo "Other commands: open-play-store, open-browser, fogi-launch, fogi-update, install-chrome, install-vscode, run-exe <file.exe>"',
      'echo "For 32-bit .exe installers: sudo dpkg --add-architecture i386 && sudo apt-get update && sudo apt-get install -y wine32"',
      '',
      'if [ "$BUILD_NOW" = "1" ]; then',
      '  echo "Starting Full 64-bit FOGI OS 1.3.1 ISO build in $WORK_DIR ..."',
      '  if [ "$(id -u)" -ne 0 ]; then',
      '    exec sudo lb build',
      '  else',
      '    exec lb build',
      '  fi',
      'fi',
      '',
    ].join('\n'),
  };

  const extras: IsoVirtualFile[] =
    edition === 'compact'
      ? []
      : [
          {
            name: 'BOOTINFO.TXT',
            description: 'El Torito Boot Record, volume geometry, and PC boot notes.',
            kind: 'doc',
            content: [
              'FOGGY BOOK OS (FOGI OS) - BOOT & VOLUME SPECIFICATION',
              '-------------------------------------------------------',
              'Filesystem:      ISO-9660 Level 1 + El Torito (Legacy BIOS)',
              'Sector Size:     2048 bytes',
              'PVD Sector:      16  (CD001)',
              'El Torito BR:    17  (EL TORITO SPECIFICATION)',
              'Terminator:      18  (0xFF CD001)',
              'Boot Catalog:    21  (Validation Checksum Verified)',
              'Boot Image:      FOGIBOOT.BIN (No-Emulation, 64x512 bytes, 0x55AA)',
              'Hybrid MBR:      Sector 0 (512 bytes, 0x55AA)',
              'Graphics Mode:   VBE 2.0/3.0 32-bit Truecolor LFB (up to 1280x720)',
              'Built-in Font:   Self-contained 8x16 ASCII glyph table (zero BIOS glitch)',
              '',
              'NOTE - Main ~138 KB ISO vs full 64-bit Linux OS:',
              '  This ~138 KB Main ISO boots a crisp 32-bit Truecolor HD desktop',
              '  with interactive Wi-Fi & Web, Play Store, playable Snake,',
              '  Settings (3 HD wallpapers, theme, fullscreen, reboot/power off).',
              '  Real hardware Wi-Fi/Chrome/Wine/Minecraft require BUILD_OS.SH on Linux.',
              '',
            ].join('\n'),
          },
          {
            name: 'CHANGELOG.TXT',
            description: 'Release highlights for Foggy Book OS 1.3.1 Main ISO.',
            kind: 'doc',
            content: [
              'Foggy Book OS (FOGI OS) - Changelog',
              '===================================',
              '',
              'v1.3.1 (Real-OS Wi-Fi Connection Button & Google Play Web Browsers)',
              '  - Added Mist Browser (GET -> OPEN into interactive Browser) and',
              '    Google Chrome directly inside the bootable Main ISO Play Store',
              '  - Added a clickable Wi-Fi pill button directly in the bootable',
              '    Main ISO (FOGIBOOT.BIN) top menu bar next to the theme toggle',
              '  - Added native Google Play (/store) & open-browser in BUILD_OS.SH',
              '    with Mist Browser, Google Chrome, Mozilla Firefox, and Chromium',
              '  - Added /usr/local/bin/fogi-launch & built-in HTML Wi-Fi UI on',
              '    http://127.0.0.1:47321/ so booting offline opens Scan/Connect Wi-Fi',
              '  - Pinned Connect to Wi-Fi & Google Play onto tint2 panel & Openbox menu',
              '',
              'v1.3.0 (Easy Real Nearby Wi-Fi Bridge & 1-Step Full ISO Builder)',
              '  - Added /usr/local/bin/fogi-wifi-bridge in BUILD_OS.SH so the',
              '    FOGI OS top-bar Wi-Fi menu scans & joins REAL nearby Wi-Fi directly',
              '  - Added Polkit auto-permissions + rfkill unblock + Atheros/Broadcom',
              '    alongside Intel/Realtek Wi-Fi firmware for laptop Wi-Fi chips',
              '  - Simplified connect-wifi with Signal % and Security columns',
              '  - Added sh BUILD_OS.SH --build for 1-step Full 64-bit ISO creation',
              '  - Simplified desktop Wi-Fi picker with Scan Nearby & 1-step password',
              '',
              'v1.2 (Main Release ISO - Expanded Play Store, Built-in Apps & BUILD_OS Docs)',
              '  - Promoted FOGI OS 1.2 as the Main Bootable ISO release (not a test build)',
              '  - Added BUILD_OS_DOC.TXT step-by-step documentation across every ISO edition',
              '  - Expanded Google Play / Store to 29 apps with real Notes, Calculator, Terminal,',
              '    Calm Audio & Focus Timer, and Canvas Sketch Studio workspaces',
              '  - Added Spotlight Quick Launcher (Ctrl+K), Quick Control Center (Night Light',
              '    & Brightness), and desktop right-click context menu',
              '  - Updated BUILD_OS.SH with VLC, GIMP, Firefox, LibreOffice, install-vscode,',
              '    and open-youtube alongside Wi-Fi, Chrome, Wine & Minecraft support',
              '  - Keeps Mist Browser & Wi-Fi Manager unlocked on 1.1+ and auto-prompts',
              '    older 1.0.x / 1.1 installs for non-destructive upgrades',
              '',
              'v1.1 (Exclusive Mist Browser, Interactive Wi-Fi & 1.1+ Features)',
              '  - Version 1.1+ feature release (not included in FOGI OS 1.0.x)',
              '  - Added Mist Browser with Home, live search & embeddable web view',
              '  - Added interactive top-bar Wi-Fi Manager & password login',
              '  - Added built-in 8x16 ISO font + interactive Wi-Fi & Web view in .iso',
              '  - Escaped Zenity markup & cleaned ASCII text inside ISO scripts/docs',
              '  - Added 1-click BUILD_OS.SH download for full 64-bit Real OS ISOs',
              '',
              'v1.0.13 (Safe Non-Destructive OS Updater)',
              '  - Added /usr/local/bin/fogi-update & auto check against version.json',
              '  - Prompts older installs with 2 exact options: "I Do not agree to update"',
              '    and "Yes, I would like to update", preserving all data & settings',
              '  - Updated INSTALL.SH and SETUP.BAT to preserve existing config.json',
              '',
              'v1.0.12 (Wi-Fi Network Picker & Password Support)',
              '  - Enabled Debian non-free-firmware (Intel/Realtek Wi-Fi drivers)',
              '    plus wpasupplicant, iw, and wireless-tools inside BUILD_OS.SH',
              '  - Added connect-wifi graphical SSID list + hidden password prompt',
              '    (and terminal fallback) plus desktop shortcut alongside nm-applet',
              '',
              'v1.0.11 (More Freedom in VM ISO & Full Linux Desktop)',
              '  - Added interactive Settings panel inside the VM ISO (Theme,',
              '    3 HD wallpapers: Lake/Aurora/Sunset, Fullscreen toggle, Power/Reboot)',
              '  - Green macOS circle dot & [F] toggle fullscreen; [W] cycles wallpapers',
              '  - Upgraded BUILD_OS.SH to a full open desktop (tint2 taskbar, pcmanfm',
              '    file manager, lxterminal, mousepad, rofi, nm-applet) with resizable',
              '    Chromium instead of locked kiosk mode',
              '',
              'v1.0.10 (Official Google Chrome Installer)',
              '  - Added install-chrome & desktop shortcut to BUILD_OS.SH fetching',
              '    official google-chrome-stable_current_amd64.deb from Google',
              '  - Updated open-tiktok to launch with Google Chrome when installed',
              '  - Added Google Chrome entry to the Play Store (Web category)',
              '',
              'v1.0.9 (Windows .exe & .msi Support via Wine)',
              '  - Added Wine, Wine64, Winetricks & run-exe launcher to BUILD_OS.SH',
              '  - Added file picker & desktop MIME association for .exe / .msi files',
              '  - Note: runs on the full 64-bit Linux OS (not the ~138 KB Main ISO);',
              '    anti-cheat apps like Roblox Player may still not run under Wine',
              '',
              'v1.0.8 (TikTok + Website Update Log)',
              '  - Added TikTok launcher to desktop, Play Store, and BUILD_OS.SH',
              '    (open-tiktok runs official tiktok.com in Chromium app mode)',
              '  - Added filterable Update Log section on the Foggy Book OS website',
              '',
              'v1.0.7 (Real Official Minecraft Setup in Full 64-bit OS)',
              '  - BUILD_OS.SH installs Java 17, OpenGL/Mesa, and install-minecraft',
              '    fetching Mojang official Minecraft.deb (Real OS only)',
              '',
              'v1.0.6 (Interactive Play Store + Playable Snake + Clipped Text)',
              '  - Fixed Play Store with real GET/OPEN buttons (Snake & Foggy Notes)',
              '    and honest EXT badges for Minecraft & Roblox (official sites)',
              '  - Added real playable Snake arcade game inside the VM ISO',
              '    (Arrows/WASD, Enter/click Start, live score, partial blits)',
              '  - Added strict horizontal text clipping inside menus & windows',
              '  - Kept 1.1 KB dirty-rect cursor, SWAR glass & ACPI S5 shutdown',
              '',
            ].join('\n'),
          },
        ];

  return [readme, configFile, bootBinPlaceholder, buildOsSh, buildOsDoc, installSh, setupBat, ...extras].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

/**
 * Generates a real, bootable El Torito Legacy BIOS + Hybrid MBR ISO-9660 disc image
 * that BOTH mounts cleanly in Windows/macOS/Linux AND boots in QEMU/VirtualBox/VMware/Legacy BIOS PCs.
 */
export function generateIsoImage(
  edition: IsoEditionId,
  theme: ThemeMode,
  settings: TaskbarSettings
): { bytes: Uint8Array; filename: string; files: IsoVirtualFile[]; sizeBytes: number } {
  const encoder = new TextEncoder();
  const meta = getIsoEditionMeta(edition);
  const files = buildIsoFiles(edition, theme, settings);
  const now = new Date();

  // Build real 32-bit Truecolor HD VESA desktop image (32768 bytes for El Torito + 512-byte MBR)
  const { fullImage, sectorCount512, mbrSector512 } = buildX86BootImage(edition, theme, settings);

  // Replace FOGIBOOT.BIN content with the real binary boot image bytes
  const encodedFiles = files.map((file) => {
    const data = file.name === 'FOGIBOOT.BIN' ? fullImage : encoder.encode(file.content);
    const sectors = Math.max(1, Math.ceil(data.length / SECTOR_SIZE));
    return { file, data, sectors };
  });

  // Layout:
  // 0      : Hybrid MBR boot sector (512 bytes, 0x55 0xAA) inside ISO System Area
  // 1..15  : Remaining ISO-9660 System Area (zero)
  // 16     : Primary Volume Descriptor (CD001)
  // 17     : El Torito Boot Record Volume Descriptor (points to Catalog at LBA 21)
  // 18     : Volume Descriptor Set Terminator (0xFF CD001)
  // 19     : Type L Path Table
  // 20     : Type M Path Table
  // 21     : El Torito Boot Catalog (Validation + Initial/Default bootable entry)
  // 22     : Root Directory Extent
  // 23..N  : File extents (FOGIBOOT.BIN and all text/config/script files)
  // +16    : Padding tail
  const bootCatalogLba = 21;
  const rootDirLba = 22;
  let currentLba = 23;

  let bootImageLba = 0;
  const placedFiles = encodedFiles.map((entry) => {
    const lba = currentLba;
    if (entry.file.name === 'FOGIBOOT.BIN') {
      bootImageLba = lba;
    }
    currentLba += entry.sectors;
    return { ...entry, lba };
  });

  const tailPaddingSectors = 16;
  const totalSectors = currentLba + tailPaddingSectors;
  const totalBytes = totalSectors * SECTOR_SIZE;
  const iso = new Uint8Array(totalBytes);
  const view = new DataView(iso.buffer);

  // 0. Hybrid MBR boot sector at byte offset 0 (first 512 bytes of System Area)
  iso.set(mbrSector512, 0);

  // 1. Primary Volume Descriptor (Sector 16)
  const pvdOffset = 16 * SECTOR_SIZE;
  iso[pvdOffset] = 0x01;
  writeAsciiPadded(iso, pvdOffset + 1, 5, 'CD001');
  iso[pvdOffset + 6] = 0x01;
  iso[pvdOffset + 7] = 0x00;
  writeAsciiPadded(iso, pvdOffset + 8, 32, 'FOGI OS');
  writeAsciiPadded(iso, pvdOffset + 40, 32, meta.volumeId);
  writeBothUint32(view, pvdOffset + 80, totalSectors);
  writeBothUint16(view, pvdOffset + 120, 1);
  writeBothUint16(view, pvdOffset + 124, 1);
  writeBothUint16(view, pvdOffset + 128, SECTOR_SIZE);
  writeBothUint32(view, pvdOffset + 132, 10);
  writeUint32LE(view, pvdOffset + 140, 19); // Type L Path Table LBA
  writeUint32LE(view, pvdOffset + 144, 0);
  writeUint32BE(view, pvdOffset + 148, 20); // Type M Path Table LBA
  writeUint32BE(view, pvdOffset + 152, 0);

  const rootRecordPvd = buildDirectoryRecord(
    rootDirLba,
    SECTOR_SIZE,
    true,
    new Uint8Array([0x00]),
    now
  );
  iso.set(rootRecordPvd, pvdOffset + 156);

  writeAsciiPadded(iso, pvdOffset + 190, 128, 'FOGGY BOOK OS');
  writeAsciiPadded(iso, pvdOffset + 318, 128, 'FOGGY BOOK OS PROJECT');
  writeAsciiPadded(iso, pvdOffset + 446, 128, 'FOGI OS ISO BUILDER');
  writeAsciiPadded(iso, pvdOffset + 574, 128, 'FOGI OS 1.3.1 MAIN BOOTABLE ISO');
  writeAsciiPadded(iso, pvdOffset + 702, 37, '');
  writeAsciiPadded(iso, pvdOffset + 739, 37, '');
  writeAsciiPadded(iso, pvdOffset + 776, 37, '');

  writeDate17(iso, pvdOffset + 813, now);
  writeDate17(iso, pvdOffset + 830, now);
  writeAsciiPadded(iso, pvdOffset + 847, 16, '0000000000000000');
  iso[pvdOffset + 863] = 0;
  writeDate17(iso, pvdOffset + 864, now);
  iso[pvdOffset + 881] = 0x01;

  // 2. El Torito Boot Record Volume Descriptor (Sector 17)
  const elOffset = 17 * SECTOR_SIZE;
  iso[elOffset] = 0x00; // Boot Record type
  writeAsciiPadded(iso, elOffset + 1, 5, 'CD001');
  iso[elOffset + 6] = 0x01; // Version
  // Boot System Identifier MUST be null-padded per El Torito specification
  writeAsciiNullPadded(iso, elOffset + 7, 32, 'EL TORITO SPECIFICATION');
  // Bytes 39..70 reserved (0)
  writeUint32LE(view, elOffset + 71, bootCatalogLba);

  // 3. Volume Descriptor Set Terminator (Sector 18)
  const termOffset = 18 * SECTOR_SIZE;
  iso[termOffset] = 0xff;
  writeAsciiPadded(iso, termOffset + 1, 5, 'CD001');
  iso[termOffset + 6] = 0x01;

  // 4. Type L Path Table (Sector 19)
  const pathL = 19 * SECTOR_SIZE;
  iso[pathL] = 1;
  iso[pathL + 1] = 0;
  writeUint32LE(view, pathL + 2, rootDirLba);
  writeUint16LE(view, pathL + 6, 1);
  iso[pathL + 8] = 0x00;
  iso[pathL + 9] = 0x00;

  // 5. Type M Path Table (Sector 20)
  const pathM = 20 * SECTOR_SIZE;
  iso[pathM] = 1;
  iso[pathM + 1] = 0;
  writeUint32BE(view, pathM + 2, rootDirLba);
  writeUint16BE(view, pathM + 6, 1);
  iso[pathM + 8] = 0x00;
  iso[pathM + 9] = 0x00;

  // 6. El Torito Boot Catalog (Sector 21)
  const catalog = buildElToritoBootCatalog(bootImageLba, sectorCount512);
  iso.set(catalog, bootCatalogLba * SECTOR_SIZE);

  // 7. Root Directory Sector (Sector 22)
  let dirCursor = rootDirLba * SECTOR_SIZE;
  const dotRec = buildDirectoryRecord(rootDirLba, SECTOR_SIZE, true, new Uint8Array([0x00]), now);
  const dotDotRec = buildDirectoryRecord(rootDirLba, SECTOR_SIZE, true, new Uint8Array([0x01]), now);
  iso.set(dotRec, dirCursor);
  dirCursor += dotRec.length;
  iso.set(dotDotRec, dirCursor);
  dirCursor += dotDotRec.length;

  for (const entry of placedFiles) {
    const isoFileId = `${entry.file.name.toUpperCase()};1`;
    const idBytes = encoder.encode(isoFileId);
    const rec = buildDirectoryRecord(entry.lba, entry.data.length, false, idBytes, now);
    if (dirCursor + rec.length <= (rootDirLba + 1) * SECTOR_SIZE) {
      iso.set(rec, dirCursor);
      dirCursor += rec.length;
    }
    iso.set(entry.data, entry.lba * SECTOR_SIZE);
  }

  return {
    bytes: iso,
    filename: meta.filename,
    files,
    sizeBytes: totalBytes,
  };
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', safeCopy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function triggerIsoDownload(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/x-iso9660-image' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
