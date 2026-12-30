export type UpdateCategory = 'Website' | 'Real OS / ISO' | 'Apps & Games';

export interface UpdateLogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  category: UpdateCategory;
  isLatest?: boolean;
  changes: string[];
}

export const UPDATE_LOG_ENTRIES: UpdateLogEntry[] = [
  {
    version: 'v1.3.1',
    date: 'Dec 30, 2026',
    title: 'FOGI OS 1.3.1 — Real-OS Wi-Fi Connection Button (Bootable ISO & Full Live OS)',
    summary:
      'Adds a visible, 1-click Wi-Fi Connection button across the actual bootable .iso top bar, the Full 64-bit Linux Live ISO panel (plus an automatic offline Wi-Fi connection screen before internet is active), and the desktop top bar & icons.',
    category: 'Real OS / ISO',
    isLatest: true,
    changes: [
      'Added a dedicated clickable "Wi-Fi" pill button directly in the bootable Main ISO (FOGIBOOT.BIN) top menu bar next to the theme toggle, plus a prominent Connect Wi-Fi window button and Startup Menu entry.',
      'Upgraded BUILD_OS.SH (Full 64-bit Linux ISO) with /usr/local/bin/fogi-launch and a built-in Wi-Fi Connection UI served at http://127.0.0.1:47321/ so booting offline before Wi-Fi is connected opens an instant Scan Nearby & Password Wi-Fi page instead of a browser offline screen.',
      'Added custom tint2 taskbar launcher buttons and Openbox right-click menu entries in BUILD_OS.SH so "Connect to Wi-Fi" is always pinned right on the panel alongside Desktop and App Menu shortcuts.',
      'Made the Wi-Fi button label always visible in the Desktop Preview top bar and added a Connect Wi-Fi desktop icon.',
    ],
  },
  {
    version: 'v1.3.0',
    date: 'Dec 30, 2026',
    title: 'FOGI OS 1.3.0 — Easy Real Nearby Wi-Fi & 1-Step Full ISO Builder',
    summary:
      'Makes connecting to real nearby Wi-Fi effortless on the Full 64-bit ISO: the top-bar Wi-Fi menu now connects directly to your Linux Wi-Fi hardware via fogi-wifi-bridge, alongside a 1-step BUILD_OS.SH --build command and broader laptop Wi-Fi firmware.',
    category: 'Real OS / ISO',
    changes: [
      'Added /usr/local/bin/fogi-wifi-bridge in BUILD_OS.SH (auto-started on boot) so the FOGI OS top-bar Wi-Fi menu scans and connects to REAL nearby Wi-Fi routers with signal percentages and 1-click password join.',
      'Added Polkit auto-permissions (50-fogi-wifi.rules), rfkill unblock, and Atheros + Broadcom Wi-Fi firmware alongside Intel/Realtek so laptop Wi-Fi chips work without root password prompts.',
      'Added a 1-step builder flag (sh BUILD_OS.SH --build) plus a clean Desktop "Connect to Wi-Fi" shortcut and signal-sorted connect-wifi picker.',
      'Simplified the Desktop Preview Wi-Fi menu with Scan Nearby, signal %, 1-click open network connect, and automatic upgrade prompts from 1.0.x, 1.1, and 1.2 without removing any data or settings.',
    ],
  },
  {
    version: 'v1.2',
    date: 'Dec 30, 2026',
    title: 'FOGI OS 1.2 — Main ISO, 29 Play Store Apps & BUILD_OS Docs',
    summary:
      'Promotes Foggy Book OS 1.2 as the official Main Bootable ISO release with 5 new built-in workspace apps, Spotlight Search, Control Center (Night Light & Brightness), an expanded 29-app Play Store, and the dedicated BUILD_OS_DOC.TXT guide bundled in every ISO.',
    category: 'Real OS / ISO',
    changes: [
      'Shipped FOGI-OS-1.2-FoggyBook.iso (volume FOGI_OS_1_2) as the official Main Bootable ISO with BUILD_OS.SH and BUILD_OS_DOC.TXT included in Standard, Custom Config, and Compact editions.',
      'Added 5 new interactive OS apps: Foggy Notes, Calculator, FOGI Shell Terminal, Calm Audio & Focus Timer, and Canvas Sketch Studio (PNG export).',
      'Added Spotlight Quick Launcher (Ctrl+K), Quick Control Center popover with Night Light filter and Display Brightness slider, and a Desktop Right-Click Context Menu.',
      'Expanded the Google Play / Store catalog to 29 apps across Games, Productivity, Media, Creative, Utilities, and Web (Steam, Epic Games, Godot, VS Code, Firefox, Spotify, VLC, OBS Studio, GIMP, Blender 3D, Figma, LibreOffice, Notion, Discord, YouTube, and more).',
      'Upgraded BUILD_OS.SH with Firefox ESR, VLC, GIMP, LibreOffice Writer, VS Code, and YouTube shortcuts alongside hardware Wi-Fi drivers, Google Chrome, Wine, and Minecraft, paired with BUILD_OS_DOC.TXT.',
    ],
  },
  {
    version: 'v1.1',
    date: 'Dec 29, 2026',
    title: 'FOGI OS 1.1 — Mist Browser & Interactive Wi-Fi Manager',
    summary:
      'Official FOGI OS 1.1 feature release (excluded from FOGI OS 1.0.x): introduces the Mist Browser, interactive Wi-Fi Manager with password authentication, and the direct Real-OS builder download. Upgrading from 1.0 prompts safely and preserves all data & settings.',
    category: 'Real OS / ISO',
    changes: [
      'Version-gated to FOGI OS 1.1+ only: stays locked on 1.0 until you choose "Yes, I would like to update" in the non-destructive OS updater.',
      'Added the interactive Mist Browser window with Home screen, live search, embeddable page view, Wi-Fi state detection, and New Tab links.',
      'Added the top-bar Wi-Fi Manager popover with On/Off switch, network picker, and WPA2 password login.',
      'Updated the bootable ISO (Wi-Fi & Web slot + globe icon) and added the 1-click "Download BUILD_OS.SH (Real Wi-Fi + Chrome OS)" button for full 64-bit Linux builds.',
    ],
  },
  {
    version: 'v1.0.13',
    date: 'Dec 29, 2026',
    title: 'Safe OS Updater (keeps all data & settings)',
    summary:
      'Added an automatic non-destructive OS updater across both the Real 64-bit OS recipe and the Desktop Preview so upgrading to any newer version (like FOGI OS 1.1) asks clearly and never wipes data or resets settings.',
    category: 'Real OS / ISO',
    changes: [
      'Added /usr/local/bin/fogi-update and Update FOGI OS desktop app to BUILD_OS.SH, plus automatic update checks on boot against /version.json.',
      'Prompts older OS versions with "Would you update your OS to FOGI OS <version> on your computer? No data will be removed, no setting will be reset." and the two exact options: "I Do not agree to update" and "Yes, I would like to update".',
      'Upgrades preserve /home user files, ~/.fogi-os/config.json, Wi-Fi networks, Wine apps, wallpapers, and apt --force-confold configs untouched.',
      'Added safe upgrade checks to INSTALL.SH, SETUP.BAT, and an interactive System Update tester in the Desktop Preview About window.',
    ],
  },
  {
    version: 'v1.0.12',
    date: 'Dec 29, 2026',
    title: 'Real Wi-Fi scanner & password login in BUILD_OS.SH',
    summary:
      'Added laptop Wi-Fi firmware, WPA/WPA2 supplicant, and a graphical Connect to Wi-Fi tool with hidden password entry inside the full 64-bit Linux OS recipe.',
    category: 'Real OS / ISO',
    changes: [
      'Enabled Debian non-free-firmware and added firmware-iwlwifi, firmware-realtek, wpasupplicant, wireless-tools, and iw in BUILD_OS.SH.',
      'Added /usr/local/bin/connect-wifi and a desktop shortcut that scans networks and prompts for your Wi-Fi password via a hidden input box (with terminal fallback).',
      'Works alongside the nm-applet Wi-Fi tray icon on the tint2 taskbar (real Wi-Fi hardware requires the full 64-bit Linux OS, not the ~123 KB test ISO).',
    ],
  },
  {
    version: 'v1.0.11',
    date: 'Dec 29, 2026',
    title: 'More freedom in the VM ISO & unlocked Linux desktop',
    summary:
      'Turned the bootable VM ISO Settings window into a live control panel with 3 HD wallpapers and fullscreen window toggling, and upgraded BUILD_OS.SH from locked kiosk mode to a full open desktop.',
    category: 'Real OS / ISO',
    changes: [
      'Added interactive Settings controls inside the VM ISO: Light/Dark theme, 3 procedural HD wallpapers (Lake, Aurora Fjord, Golden Sunset), Normal/Full window size, and Reboot/Power Off buttons.',
      'Made the green circular titlebar dot and F key toggle fullscreen inside the VM ISO, and W cycle wallpapers.',
      'Upgraded BUILD_OS.SH to install tint2 taskbar, pcmanfm file manager, lxterminal, mousepad, rofi app launcher, and nm-applet Wi-Fi tray icon.',
      'Switched Chromium in BUILD_OS.SH from locked kiosk mode to a normal resizable browser window with tabs and downloads.',
    ],
  },
  {
    version: 'v1.0.10',
    date: 'Dec 29, 2026',
    title: 'Official Google Chrome installer added',
    summary:
      'Added Google Chrome to the Play Store and the full 64-bit Linux OS recipe (BUILD_OS.SH) so you can browse and download files normally alongside Chromium.',
    category: 'Apps & Games',
    changes: [
      'Added /usr/local/bin/install-chrome and a desktop shortcut to BUILD_OS.SH downloading Google’s official Linux .deb installer.',
      'Updated open-tiktok in BUILD_OS.SH to prefer Google Chrome when installed (falling back cleanly to Chromium).',
      'Added Google Chrome to the Play Store Web category with an official download link.',
    ],
  },
  {
    version: 'v1.0.9',
    date: 'Dec 29, 2026',
    title: 'Windows .exe & .msi installer support via Wine',
    summary:
      'Upgraded the full 64-bit Linux Live ISO recipe (BUILD_OS.SH) with Wine, Winetricks, and a double-click/CLI installer runner for Windows .exe and .msi apps.',
    category: 'Real OS / ISO',
    changes: [
      'Added wine, wine64, winetricks, cabextract, mesa-vulkan-drivers, xdg-utils, and zenity to BUILD_OS.SH.',
      'Added /usr/local/bin/run-exe with a graphical file picker and automatic msiexec handling for .msi installers.',
      'Registered fogi-wine.desktop MIME associations so .exe and .msi files can open directly inside the full 64-bit OS.',
      'Added clear note that .exe support requires the full 64-bit Linux OS (not the ~117 KB test ISO or web preview), and anti-cheat-protected apps like official Roblox Player may still not work under Wine.',
    ],
  },
  {
    version: 'v1.0.8',
    date: 'Dec 29, 2026',
    title: 'TikTok app launcher & Website Update Log',
    summary:
      'Added TikTok to both the Foggy Book OS desktop preview and the full 64-bit Linux OS recipe, plus a live Update Log right here on the website.',
    category: 'Apps & Games',
    changes: [
      'Added TikTok to the floating taskbar, Startup Menu app library, and Play Store with quick links to For You, Following, Explore, LIVE, and Upload.',
      'Updated BUILD_OS.SH inside the downloaded ISO to include an open-tiktok standalone Chromium app launcher and desktop shortcut.',
      'Added this filterable Update Log section and navigation links on the website so everyone can track new releases.',
      'Updated Startup Menu external links to use safe anchor tags instead of popup calls.',
    ],
  },
  {
    version: 'v1.0.7',
    date: 'Dec 29, 2026',
    title: 'Real official Minecraft setup (Full 64-bit OS only)',
    summary:
      'Upgraded the full 64-bit Linux Live ISO recipe to support installing the official Mojang Minecraft Launcher directly once booted.',
    category: 'Real OS / ISO',
    changes: [
      'Added Java 17 (openjdk-17-jre), OpenGL/Mesa, and audio/input libraries to BUILD_OS.SH.',
      'Added the /usr/local/bin/install-minecraft command and desktop shortcut downloading Mojang’s official Minecraft.deb launcher.',
      'Marked Minecraft clearly as "Real OS Only" in the web Play Store (not bundled in the preview or tiny ~117 KB test ISO).',
      'Fixed missing openbox autostart directory creation and validated BUILD_OS.SH shell syntax with sh -n.',
    ],
  },
  {
    version: 'v1.0.6',
    date: 'Dec 28, 2026',
    title: 'Interactive Play Store, playable Snake VM game & clipped text',
    summary:
      'Turned the bootable VM ISO Play Store and games slot into real interactive tools while keeping text cleanly contained.',
    category: 'Real OS / ISO',
    changes: [
      'Added clickable GET, OPEN, OK, and EXT buttons inside the VM ISO Play Store with installed app tracking.',
      'Added a real playable Snake game inside the bootable ISO (Arrows/WASD, Enter/Start button, live score, partial redraws).',
      'Added strict horizontal text clipping so menu and window labels never overflow outside their frames.',
      'Added a Games category and Open buttons for installed apps in the web Play Store.',
    ],
  },
  {
    version: 'v1.0.5',
    date: 'Dec 27, 2026',
    title: 'Wallpapers, resizable full-screen windows & Games Arcade',
    summary:
      'Brought full window resizing, custom wallpapers, and 4 real browser games to the live desktop preview.',
    category: 'Website',
    changes: [
      'Added wallpaper presets (Misty Lake, Twilight Ridge, Aurora Fjord, Golden Sunrise) plus custom photo upload saved locally.',
      'Upgraded every OS window with 8-direction edge/corner drag resizing and an Expand/Shrink full-screen toggle button.',
      'Built the FOGI Games Arcade with 4 real playable games: Snake, Brick Breaker, Tic-Tac-Toe, and Memory Match.',
      'Persisted wallpapers and game best scores in browser localStorage.',
    ],
  },
  {
    version: 'v1.0.4',
    date: 'Dec 26, 2026',
    title: 'HD 32-bit VESA performance upgrade',
    summary:
      'Major rendering optimization inside the bootable ISO to remove lag in QEMU, VirtualBox, UTM, and Zelicra.',
    category: 'Real OS / ISO',
    changes: [
      'Replaced full-screen redraws with a 1.1 KB dirty-rect PS/2 mouse cursor save/restore buffer.',
      'Added fast branchless SWAR RGB glass blending and opaque scanline fills.',
      'Switched the boot splash and live RTC clock bar to partial rectangle blits.',
      'Added setup instructions for MacBook/iMac (UTM & Homebrew QEMU), PC, and Zelicra.',
    ],
  },
  {
    version: 'v1.0.3',
    date: 'Dec 25, 2026',
    title: 'Tall Startup Menu, Play Store & Power Off button',
    summary:
      'Refined the layout with a taller app-library Startup Menu, rounded HD visuals, and real ACPI shutdown.',
    category: 'Apps & Games',
    changes: [
      'Redesigned the Startup Menu as a tall full-height panel with app library search and a top-left power-off button.',
      'Slimmed down the floating taskbar and improved visual smoothness across menus and icons.',
      'Added real ACPI S5 power-off support inside the bootable VM ISO.',
    ],
  },
  {
    version: 'v1.0.2',
    date: 'Dec 24, 2026',
    title: 'Boot loading screen & Legacy BIOS El Torito fixes',
    summary:
      'Added an authentic OS startup sequence and resolved disc booting issues across PC VMs and Zelicra.',
    category: 'Real OS / ISO',
    changes: [
      'Added an ordinary PC-style boot loading screen before entering the desktop.',
      'Verified El Torito boot catalog checksum, CD-ROM boot sector layout, and Hybrid MBR headers.',
      'Documented the exact QEMU boot command and Legacy BIOS settings.',
    ],
  },
  {
    version: 'v1.0.1',
    date: 'Dec 23, 2026',
    title: 'Foggy Book OS 1.0 initial preview',
    summary:
      'Launched the interactive web desktop combining macOS clarity with Windows flexibility and downloadable ISO-9660 images.',
    category: 'Website',
    changes: [
      'Released the live desktop preview with top menu bar, live clock, dark/light mode, and floating customizable taskbar.',
      'Added integrated News and Google News windows alongside ISO file inspection and SHA-256 verification.',
      'Added three downloadable ISO editions: Standard, Custom Config, and Compact.',
    ],
  },
];
