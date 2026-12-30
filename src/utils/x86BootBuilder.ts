import type { IsoEditionId, TaskbarSettings, ThemeMode } from '../types/os';
import { buildAsciiFont8x16Bytes } from './vgaFont8x16';

/**
 * Dual-mode (16-bit Real Mode VBE loader + 32-bit Flat Protected Mode Truecolor HD Engine)
 * assembling to segment 0x07C0:0x0000 (linear base 0x00007C00).
 *
 * Output image: 32768 bytes (64 x 512-byte El Torito No-Emulation sectors).
 * Graphics: Auto-selects the highest 32-bit Truecolor VESA Linear Framebuffer
 *   (1280x720x32 HD -> 1024x768x32 -> 800x600x32 -> 640x480x32)
 *   with double buffering, cached HD alpine lake wallpaper, true per-pixel
 *   anti-aliased SDF circles & rounded glass cards, fast SWAR alpha blending,
 *   opaque scanline fast paths, 1.1 KB dirty-rect PS/2 mouse cursor,
 *   partial boot-splash & topbar clock blits, built-in self-contained 8x16 font
 *   (zero BIOS font dependency), 7 vector-drawn rounded icons
 *   (incl. Play Store & Wi-Fi/Web), tall default-open Startup Menu with top-left
 *   Power Off, slim pill floating taskbar, live CMOS RTC clock, and ACPI S5 shutdown.
 */

const LOAD_BASE = 0x7c00;
const VBE_INFO_ADDR = 0x2000; // 512 bytes
const VBE_MODE_ADDR = 0x2200; // 256 bytes
const BACK_BUF = 0x00200000; // up to 4 MB (1280x800x4 = 4,096,000)
const WALL_BUF = 0x00600000; // up to 4 MB cached HD alpine wallpaper
const IMAGE_SIZE = 32768; // 64 x 512-byte virtual sectors

class Asm {
  bytes: number[] = [];
  private labels = new Map<string, number>();
  private abs16Fix: { pos: number; label: string }[] = [];
  private abs32Fix: { pos: number; label: string }[] = [];
  private rel8Fix: { pos: number; label: string }[] = [];
  private rel16Fix: { pos: number; label: string }[] = [];
  private rel32Fix: { pos: number; label: string }[] = [];

  get offset() {
    return this.bytes.length;
  }

  label(name: string) {
    if (this.labels.has(name)) {
      throw new Error(`Duplicate label: ${name}`);
    }
    this.labels.set(name, this.bytes.length);
  }

  db(...vals: number[]) {
    for (const v of vals) this.bytes.push(v & 0xff);
  }
  dw(...vals: number[]) {
    for (const v of vals) this.bytes.push(v & 0xff, (v >> 8) & 0xff);
  }
  dd(...vals: number[]) {
    for (const v of vals) {
      this.bytes.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >>> 24) & 0xff);
    }
  }
  resb(n: number) {
    for (let i = 0; i < n; i++) this.bytes.push(0);
  }
  align(n: number) {
    while (this.bytes.length % n !== 0) this.bytes.push(0x90);
  }
  asciiZ(s: string) {
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      this.bytes.push(c >= 0x20 && c <= 0x7e ? c : 0x20);
    }
    this.bytes.push(0);
  }

  refAbs16(label: string) {
    this.abs16Fix.push({ pos: this.bytes.length, label });
    this.bytes.push(0, 0);
  }
  refAbs32(label: string) {
    this.abs32Fix.push({ pos: this.bytes.length, label });
    this.bytes.push(0, 0, 0, 0);
  }
  refRel8(label: string) {
    this.rel8Fix.push({ pos: this.bytes.length, label });
    this.bytes.push(0);
  }
  refRel16(label: string) {
    this.rel16Fix.push({ pos: this.bytes.length, label });
    this.bytes.push(0, 0);
  }
  refRel32(label: string) {
    this.rel32Fix.push({ pos: this.bytes.length, label });
    this.bytes.push(0, 0, 0, 0);
  }

  // ---- Shared primitives ----
  cli() { this.db(0xfa); }
  sti() { this.db(0xfb); }
  cld() { this.db(0xfc); }
  hlt() { this.db(0xf4); }
  ret() { this.db(0xc3); }
  int(n: number) { this.db(0xcd, n & 0xff); }
  inAlPort(p: number) { this.db(0xe4, p & 0xff); }
  outPortAl(p: number) { this.db(0xe6, p & 0xff); }
  inAlDx() { this.db(0xec); }
  outDxAl() { this.db(0xee); }
  outDxAx16() { this.db(0x66, 0xef); } // in 32-bit mode: out dx, ax
  outDxEax() { this.db(0xef); }

  // ---- 16-bit Real Mode helpers (CS=DS=0x07C0) ----
  jmpFar16(seg: number, off: number) { this.db(0xea); this.dw(off, seg); }
  jmpShort(label: string) { this.db(0xeb); this.refRel8(label); }
  jmpNear16(label: string) { this.db(0xe9); this.refRel16(label); }
  jeShort(label: string) { this.db(0x74); this.refRel8(label); }
  jneShort(label: string) { this.db(0x75); this.refRel8(label); }
  jbShort(label: string) { this.db(0x72); this.refRel8(label); }
  jbeShort(label: string) { this.db(0x76); this.refRel8(label); }
  jaShort(label: string) { this.db(0x77); this.refRel8(label); }
  jaeShort(label: string) { this.db(0x73); this.refRel8(label); }
  jlShort(label: string) { this.db(0x7c); this.refRel8(label); }
  jleShort(label: string) { this.db(0x7e); this.refRel8(label); }
  jgShort(label: string) { this.db(0x7f); this.refRel8(label); }
  jgeShort(label: string) { this.db(0x7d); this.refRel8(label); }
  call16(label: string) { this.db(0xe8); this.refRel16(label); }

  // 16-bit moves/alu
  r16_movAx(v: number) { this.db(0xb8); this.dw(v); }
  r16_movBx(v: number) { this.db(0xbb); this.dw(v); }
  r16_movCx(v: number) { this.db(0xb9); this.dw(v); }
  r16_movDx(v: number) { this.db(0xba); this.dw(v); }
  r16_movSi(v: number) { this.db(0xbe); this.dw(v); }
  r16_movDi(v: number) { this.db(0xbf); this.dw(v); }
  r16_movSp(v: number) { this.db(0xbc); this.dw(v); }
  r16_movSiLabel(l: string) { this.db(0xbe); this.refAbs16(l); }
  r16_movAl(v: number) { this.db(0xb0, v & 0xff); }
  r16_movAh(v: number) { this.db(0xb4, v & 0xff); }
  r16_movBh(v: number) { this.db(0xb7, v & 0xff); }
  r16_xorAxAx() { this.db(0x31, 0xc0); }
  r16_xorBxBx() { this.db(0x31, 0xdb); }
  r16_movDsAx() { this.db(0x8e, 0xd8); }
  r16_movEsAx() { this.db(0x8e, 0xc0); }
  r16_movSsAx() { this.db(0x8e, 0xd0); }
  r16_pushDs() { this.db(0x1e); }
  r16_popDs() { this.db(0x1f); }
  r16_pushEs() { this.db(0x06); }
  r16_popEs() { this.db(0x07); }
  r16_pushAx() { this.db(0x50); }
  r16_popAx() { this.db(0x58); }
  r16_pushCx() { this.db(0x51); }
  r16_popCx() { this.db(0x59); }

  // ---- 32-bit Protected Mode helpers (flat base 0, linked at 0x7C00) ----
  jmp32(label: string) { this.db(0xe9); this.refRel32(label); }
  je32(label: string) { this.db(0x0f, 0x84); this.refRel32(label); }
  jne32(label: string) { this.db(0x0f, 0x85); this.refRel32(label); }
  jb32(label: string) { this.db(0x0f, 0x82); this.refRel32(label); }
  jae32(label: string) { this.db(0x0f, 0x83); this.refRel32(label); }
  jbe32(label: string) { this.db(0x0f, 0x86); this.refRel32(label); }
  ja32(label: string) { this.db(0x0f, 0x87); this.refRel32(label); }
  jl32(label: string) { this.db(0x0f, 0x8c); this.refRel32(label); }
  jge32(label: string) { this.db(0x0f, 0x8d); this.refRel32(label); }
  jle32(label: string) { this.db(0x0f, 0x8e); this.refRel32(label); }
  jg32(label: string) { this.db(0x0f, 0x8f); this.refRel32(label); }
  call32(label: string) { this.db(0xe8); this.refRel32(label); }

  push(r: Reg32) { this.db(0x50 + r); }
  pop(r: Reg32) { this.db(0x58 + r); }
  movImm(r: Reg32, imm: number) { this.db(0xb8 + r); this.dd(imm); }
  movLabel(r: Reg32, label: string) { this.db(0xb8 + r); this.refAbs32(label); }
  movRR(dst: Reg32, src: Reg32) { this.db(0x89, 0xc0 | (src << 3) | dst); }
  movRMem(dst: Reg32, label: string) {
    if (dst === EAX) {
      this.db(0xa1);
      this.refAbs32(label);
    } else {
      this.db(0x8b, 0x05 | (dst << 3));
      this.refAbs32(label);
    }
  }
  movMemR(label: string, src: Reg32) {
    if (src === EAX) {
      this.db(0xa3);
      this.refAbs32(label);
    } else {
      this.db(0x89, 0x05 | (src << 3));
      this.refAbs32(label);
    }
  }
  movMemImm(label: string, imm: number) {
    this.db(0xc7, 0x05);
    this.refAbs32(label);
    this.dd(imm);
  }
  movByteMemImm(label: string, imm: number) {
    this.db(0xc6, 0x05);
    this.refAbs32(label);
    this.db(imm & 0xff);
  }
  movzxRByteMem(dst: Reg32, label: string) {
    this.db(0x0f, 0xb6, 0x05 | (dst << 3));
    this.refAbs32(label);
  }
  movMemByteAl(label: string) {
    this.db(0xa2);
    this.refAbs32(label);
  }
  movAlMem(label: string) {
    this.db(0xa0);
    this.refAbs32(label);
  }
  movRPtr(dst: Reg32, base: Reg32) {
    // mov dst, [base] (safe for base !== ESP && base !== EBP)
    this.db(0x8b, (dst << 3) | base);
  }
  movPtrR(base: Reg32, src: Reg32) {
    // mov [base], src (safe for base !== ESP && base !== EBP)
    this.db(0x89, (src << 3) | base);
  }
  movzxRBytePtr(dst: Reg32, base: Reg32) {
    this.db(0x0f, 0xb6, (dst << 3) | base);
  }
  movzxRWordPtr(dst: Reg32, base: Reg32) {
    this.db(0x0f, 0xb7, (dst << 3) | base);
  }
  movBytePtrAl(base: Reg32) {
    this.db(0x88, base);
  }
  xorRR(a: Reg32, b: Reg32) { this.db(0x31, 0xc0 | (b << 3) | a); }
  addRR(dst: Reg32, src: Reg32) { this.db(0x01, 0xc0 | (src << 3) | dst); }
  subRR(dst: Reg32, src: Reg32) { this.db(0x29, 0xc0 | (src << 3) | dst); }
  andRR(dst: Reg32, src: Reg32) { this.db(0x21, 0xc0 | (src << 3) | dst); }
  orRR(dst: Reg32, src: Reg32) { this.db(0x09, 0xc0 | (src << 3) | dst); }
  cmpRR(a: Reg32, b: Reg32) { this.db(0x39, 0xc0 | (b << 3) | a); }
  testRR(a: Reg32, b: Reg32) { this.db(0x85, 0xc0 | (b << 3) | a); }
  addRImm(r: Reg32, imm: number) { this.db(0x81, 0xc0 | r); this.dd(imm); }
  subRImm(r: Reg32, imm: number) { this.db(0x81, 0xe8 | r); this.dd(imm); }
  andRImm(r: Reg32, imm: number) { this.db(0x81, 0xe0 | r); this.dd(imm); }
  orRImm(r: Reg32, imm: number) { this.db(0x81, 0xc8 | r); this.dd(imm); }
  xorRImm(r: Reg32, imm: number) { this.db(0x81, 0xf0 | r); this.dd(imm); }
  cmpRImm(r: Reg32, imm: number) { this.db(0x81, 0xf8 | r); this.dd(imm); }
  cmpMemImm(label: string, imm: number) {
    this.db(0x81, 0x3d);
    this.refAbs32(label);
    this.dd(imm);
  }
  cmpByteMemImm(label: string, imm: number) {
    this.db(0x80, 0x3d);
    this.refAbs32(label);
    this.db(imm & 0xff);
  }
  testAlImm(imm: number) { this.db(0xa8, imm & 0xff); }
  cmpAlImm(imm: number) { this.db(0x3c, imm & 0xff); }
  andAlImm(imm: number) { this.db(0x24, imm & 0xff); }
  addAlImm(imm: number) { this.db(0x04, imm & 0xff); }
  shrAl(n: number) { this.db(0xc0, 0xe8, n & 0x1f); }
  shlR(r: Reg32, n: number) { this.db(0xc1, 0xe0 | r, n & 0x1f); }
  shrR(r: Reg32, n: number) { this.db(0xc1, 0xe8 | r, n & 0x1f); }
  sarR(r: Reg32, n: number) { this.db(0xc1, 0xf8 | r, n & 0x1f); }
  imulRR(dst: Reg32, src: Reg32) { this.db(0x0f, 0xaf, 0xc0 | (dst << 3) | src); }
  imulRImm(dst: Reg32, imm: number) { this.db(0x69, 0xc0 | (dst << 3) | dst); this.dd(imm); }
  cdq() { this.db(0x99); }
  idivR(r: Reg32) { this.db(0xf7, 0xf8 | r); }
  divR(r: Reg32) { this.db(0xf7, 0xf0 | r); }
  incR(r: Reg32) { this.db(0x40 + r); }
  decR(r: Reg32) { this.db(0x48 + r); }
  negR(r: Reg32) { this.db(0xf7, 0xd8 | r); }
  repMovsd() { this.db(0xf3, 0xa5); }
  repStosd() { this.db(0xf3, 0xab); }
  movsd() { this.db(0xa5); }
  lodsb() { this.db(0xac); }
  movsxEaxAl() { this.db(0x0f, 0xbe, 0xc0); }

  writeBootSig512() {
    if (this.bytes.length > 510) {
      throw new Error(`Sector 0 boot stub exceeded 510 bytes: ${this.bytes.length}`);
    }
    while (this.bytes.length < 510) this.bytes.push(0x90);
    this.bytes.push(0x55, 0xaa);
  }

  finalize(targetSize: number): Uint8Array {
    for (const fx of this.abs16Fix) {
      const t = this.labels.get(fx.label);
      if (t === undefined) throw new Error(`Missing abs16 label: ${fx.label}`);
      this.bytes[fx.pos] = t & 0xff;
      this.bytes[fx.pos + 1] = (t >> 8) & 0xff;
    }
    for (const fx of this.abs32Fix) {
      const t = this.labels.get(fx.label);
      if (t === undefined) throw new Error(`Missing abs32 label: ${fx.label}`);
      const lin = LOAD_BASE + t;
      this.bytes[fx.pos] = lin & 0xff;
      this.bytes[fx.pos + 1] = (lin >> 8) & 0xff;
      this.bytes[fx.pos + 2] = (lin >> 16) & 0xff;
      this.bytes[fx.pos + 3] = (lin >>> 24) & 0xff;
    }
    for (const fx of this.rel8Fix) {
      const t = this.labels.get(fx.label);
      if (t === undefined) throw new Error(`Missing rel8 label: ${fx.label}`);
      const rel = t - (fx.pos + 1);
      if (rel < -128 || rel > 127) throw new Error(`rel8 overflow for ${fx.label}: ${rel}`);
      this.bytes[fx.pos] = rel & 0xff;
    }
    for (const fx of this.rel16Fix) {
      const t = this.labels.get(fx.label);
      if (t === undefined) throw new Error(`Missing rel16 label: ${fx.label}`);
      const rel = t - (fx.pos + 2);
      if (rel < -32768 || rel > 32767) throw new Error(`rel16 overflow for ${fx.label}: ${rel}`);
      this.bytes[fx.pos] = rel & 0xff;
      this.bytes[fx.pos + 1] = (rel >> 8) & 0xff;
    }
    for (const fx of this.rel32Fix) {
      const t = this.labels.get(fx.label);
      if (t === undefined) throw new Error(`Missing rel32 label: ${fx.label}`);
      const rel = t - (fx.pos + 4);
      this.bytes[fx.pos] = rel & 0xff;
      this.bytes[fx.pos + 1] = (rel >> 8) & 0xff;
      this.bytes[fx.pos + 2] = (rel >> 16) & 0xff;
      this.bytes[fx.pos + 3] = (rel >>> 24) & 0xff;
    }
    if (this.bytes.length > targetSize) {
      throw new Error(`HD boot image too large: ${this.bytes.length} > ${targetSize}`);
    }
    const out = new Uint8Array(targetSize);
    out.set(this.bytes, 0);
    return out;
  }
}

const EAX = 0;
const ECX = 1;
const EDX = 2;
const EBX = 3;
const ESI = 6;
const EDI = 7;
type Reg32 = 0 | 1 | 2 | 3 | 6 | 7;

function hexToRgb24(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0x2563eb;
  return (r << 16) | (g << 8) | b;
}

/** 129 smooth height control points (0..1000 normalized) for layered HD mountain ridges */
function makeRidgeTable(seed: number, amp1: number, amp2: number, base: number): number[] {
  const arr: number[] = [];
  for (let i = 0; i <= 128; i++) {
    const t = i / 128;
    const h =
      base -
      amp1 * Math.sin(t * Math.PI * 1.1 + seed) -
      amp2 * Math.abs(Math.sin(t * Math.PI * 2.8 + seed * 1.7)) -
      0.04 * Math.cos(t * Math.PI * 6.5 + seed * 0.9);
    arr.push(Math.max(120, Math.min(920, Math.round(h * 1000))));
  }
  return arr;
}

// 14x20 smooth arrow cursor (0=transparent, 1=dark outline, 2=pure white fill, 3=soft shadow)
const CURSOR_W = 14;
const CURSOR_H = 20;
const CURSOR_PIXELS: number[] = [
  1,0,0,0,0,0,0,0,0,0,0,0,0,0,
  1,1,0,0,0,0,0,0,0,0,0,0,0,0,
  1,2,1,0,0,0,0,0,0,0,0,0,0,0,
  1,2,2,1,0,0,0,0,0,0,0,0,0,0,
  1,2,2,2,1,0,0,0,0,0,0,0,0,0,
  1,2,2,2,2,1,0,0,0,0,0,0,0,0,
  1,2,2,2,2,2,1,0,0,0,0,0,0,0,
  1,2,2,2,2,2,2,1,0,0,0,0,0,0,
  1,2,2,2,2,2,2,2,1,0,0,0,0,0,
  1,2,2,2,2,2,2,2,2,1,0,0,0,0,
  1,2,2,2,2,2,2,2,2,2,1,0,0,0,
  1,2,2,2,2,2,2,2,2,2,2,1,0,0,
  1,2,2,2,2,2,2,1,1,1,1,1,1,0,
  1,2,2,2,1,2,2,1,0,0,0,0,0,0,
  1,2,2,1,0,1,2,2,1,0,0,0,0,0,
  1,2,1,0,0,1,2,2,1,0,0,0,0,0,
  1,1,0,0,0,0,1,2,2,1,0,0,0,0,
  0,0,0,0,0,0,1,2,2,1,0,0,0,0,
  0,0,0,0,0,0,0,1,1,0,0,0,0,0,
  0,0,0,0,0,0,0,0,0,0,0,0,0,0,
];

export function buildX86BootImage(
  edition: IsoEditionId,
  theme: ThemeMode,
  settings: TaskbarSettings
): { fullImage: Uint8Array; sectorCount512: number; mbrSector512: Uint8Array } {
  const a = new Asm();
  const accentRgb = hexToRgb24(settings.accentColor);
  const initTheme = theme === 'dark' ? 1 : 0;
  const ridgeFar = makeRidgeTable(0.4, 0.16, 0.12, 0.72);
  const ridgeNear = makeRidgeTable(1.9, 0.11, 0.10, 0.80);

  // =========================================================================
  // SECTOR 0 (0..509): 16-bit Real Mode Bootloader
  //   1. Segment + stack setup
  //   2. Fetch crisp 8x16 BIOS VGA ROM font -> 0x00002400
  //   3. Enable A20 gate (BIOS int 15h + Fast A20 port 0x92)
  //   4. Scan VBE 2.0/3.0 modes for best 32-bit Truecolor LFB HD mode
  //   5. Initialize PS/2 mouse (polling mode, IRQ12 disabled)
  //   6. Load flat 4GB GDT, enable CR0.PE=1, far-jump to 32-bit HD engine!
  // =========================================================================
  a.jmpFar16(0x07c0, 0x0005);
  a.cli();
  a.r16_movAx(0x07c0);
  a.r16_movDsAx();
  a.r16_movEsAx();
  a.r16_xorAxAx();
  a.r16_movSsAx();
  a.r16_movSp(0x7000);
  a.sti();
  a.cld();

  // 1. Enable A20 gate (BIOS + Fast A20 port 0x92)
  a.r16_movAx(0x2401);
  a.int(0x15);
  a.inAlPort(0x92);
  a.db(0x0c, 0x02); // or al, 2
  a.db(0x24, 0xfe); // and al, 0xFE
  a.outPortAl(0x92);

  // 3. Call VBE 2.0/3.0 HD mode scanner (sets best 32bpp LFB mode + stores info at rm_fb_*)
  a.call16('rm_setup_vbe');

  // 4. Init PS/2 mouse safely in Real Mode with bounded timeouts
  a.call16('rm_ps2_init');

  // 5. Switch to Flat 32-bit Protected Mode (CS=0x08, DS=ES=SS=0x10, base 0, limit 4GB)
  a.cli();
  a.db(0x0f, 0x01, 0x16); a.refAbs16('gdt_desc'); // lgdt [gdt_desc]
  a.db(0x0f, 0x20, 0xc0); // mov eax, cr0
  a.db(0x66, 0x83, 0xc8, 0x01); // or eax, 1
  a.db(0x0f, 0x22, 0xc0); // mov cr0, eax
  // Far jump with operand-size override (0x66) to 32-bit entry!
  a.db(0x66, 0xea); a.refAbs32('pm32_entry'); a.dw(0x0008);

  // Minimal fallback text if VBE 32bpp not available
  a.label('rm_vbe_fail');
  a.r16_movAx(0x0003); a.int(0x10);
  a.r16_movSiLabel('str_no_vbe');
  a.label('rm_fp');
  a.db(0xac); a.db(0x84, 0xc0); a.jeShort('rm_fh');
  a.r16_movAh(0x0e); a.int(0x10); a.jmpShort('rm_fp');
  a.label('rm_fh'); a.cli(); a.hlt(); a.jmpShort('rm_fh');

  // GDT (24 bytes: null, code 0x08, data 0x10)
  a.label('gdt_start');
  a.dd(0, 0);
  // 0x08: 32-bit flat code (limit=4GB, G=1, D=1, P=1, ring 0, exec/read)
  a.dw(0xffff, 0x0000); a.db(0x00, 0x9a, 0xcf, 0x00);
  // 0x10: 32-bit flat data (limit=4GB, G=1, B=1, P=1, ring 0, read/write)
  a.dw(0xffff, 0x0000); a.db(0x00, 0x92, 0xcf, 0x00);
  a.label('gdt_desc');
  a.dw(23); // size - 1
  a.refAbs32('gdt_start');

  a.label('str_no_vbe');
  a.asciiZ('FOGI OS needs VBE 32-bit VGA (use std/bochs VGA)');

  a.writeBootSig512();

  // =========================================================================
  // REAL-MODE HELPERS (starts at byte 512, executed before PM32 switch)
  // =========================================================================
  a.label('rm_setup_vbe');
  // Clear ES to 0x0000 so VBE buffers sit at linear 0x2000 & 0x2200
  a.r16_xorAxAx();
  a.r16_movEsAx();
  // Write 'VBE2' signature at ES:0x2000
  a.db(0x26, 0xc7, 0x06); a.dw(VBE_INFO_ADDR); a.dw(0x4256); // 'VB'
  a.db(0x26, 0xc7, 0x06); a.dw(VBE_INFO_ADDR + 2); a.dw(0x3245); // 'E2'
  // int 10h AX=4F00h ES:DI=0x0000:0x2000
  a.r16_movAx(0x4f00);
  a.r16_movDi(VBE_INFO_ADDR);
  a.int(0x10);
  a.db(0x3d, 0x4f, 0x00); // cmp ax, 0x004F
  a.jeShort('rv_ok');
  a.jmpNear16('rm_try_hardcoded');

  a.label('rv_ok');
  // Read VideoModePtr far pointer from ES:[0x200E] (off), ES:[0x2010] (seg)
  a.db(0x26, 0x8b, 0x36); a.dw(VBE_INFO_ADDR + 14); // mov si, es:[0x200E]
  a.db(0x26, 0x8b, 0x1e); a.dw(VBE_INFO_ADDR + 16); // mov bx, es:[0x2010]

  a.label('rv_loop');
  // Read uint16 mode = [BX:SI] into CX
  a.r16_pushDs();
  a.db(0x8e, 0xdb); // mov ds, bx
  a.db(0x8b, 0x0c); // mov cx, [si]
  a.r16_popDs();
  a.db(0x83, 0xc6, 0x02); // add si, 2
  a.db(0x81, 0xf9, 0xff, 0xff); // cmp cx, 0xFFFF
  a.jneShort('rv_not_end');
  a.jmpNear16('rv_end_scan');
  a.label('rv_not_end');

  // Save SI, BX
  a.db(0x56, 0x53, 0x51); // push si, bx, cx
  a.r16_movAx(0x4f01);
  a.r16_movDi(VBE_MODE_ADDR);
  a.int(0x10);
  a.db(0x59, 0x5b, 0x5e); // pop cx, bx, si
  a.db(0x3d, 0x4f, 0x00); // cmp ax, 0x004F
  a.jneShort('rv_loop');

  // Check attributes bit 4 (graphics) + bit 7 (LFB) => 0x0090
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x00); // mov ax, es:[0x2200]
  a.db(0x25, 0x90, 0x00); // and ax, 0x0090
  a.db(0x3d, 0x90, 0x00); // cmp ax, 0x0090
  a.jneShort('rv_loop');

  // Check DirectColor (memModel == 6 at +0x1B) and bpp == 32 (at +0x19)
  a.db(0x26, 0x80, 0x3e); a.dw(VBE_MODE_ADDR + 0x1b); a.db(0x06);
  a.jneShort('rv_loop');
  a.db(0x26, 0x80, 0x3e); a.dw(VBE_MODE_ADDR + 0x19); a.db(0x20);
  a.jneShort('rv_loop');

  // Check width (AX = W) and height (DX = H)
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x12); // W
  a.db(0x26, 0x8b, 0x16); a.dw(VBE_MODE_ADDR + 0x14); // H
  // Skip modes > 1280x800 (keeps software rendering blazing fast & inside 4MB buffers)
  a.db(0x3d); a.dw(1280); a.jaShort('rv_loop');
  a.db(0x81, 0xfa); a.dw(800); a.jaShort('rv_loop');
  a.db(0x3d); a.dw(640); a.jbShort('rv_loop');
  a.db(0x81, 0xfa); a.dw(480); a.jbShort('rv_loop');

  // Score candidate in BP: prefer 1280x720 (100), 1024x768 (90), 1280x800 (85), 800x600 (70), 640x480 (50), else 40
  a.db(0xbd); a.dw(40); // mov bp, 40
  a.db(0x3d); a.dw(1280); a.jneShort('sc_1024');
  a.db(0x81, 0xfa); a.dw(720); a.jneShort('sc_1280_800');
  a.db(0xbd); a.dw(100); a.jmpShort('sc_cmp');
  a.label('sc_1280_800');
  a.db(0x81, 0xfa); a.dw(800); a.jneShort('sc_cmp');
  a.db(0xbd); a.dw(85); a.jmpShort('sc_cmp');
  a.label('sc_1024');
  a.db(0x3d); a.dw(1024); a.jneShort('sc_800');
  a.db(0x81, 0xfa); a.dw(768); a.jneShort('sc_cmp');
  a.db(0xbd); a.dw(90); a.jmpShort('sc_cmp');
  a.label('sc_800');
  a.db(0x3d); a.dw(800); a.jneShort('sc_640');
  a.db(0x81, 0xfa); a.dw(600); a.jneShort('sc_cmp');
  a.db(0xbd); a.dw(70); a.jmpShort('sc_cmp');
  a.label('sc_640');
  a.db(0x3d); a.dw(640); a.jneShort('sc_cmp');
  a.db(0x81, 0xfa); a.dw(480); a.jneShort('sc_cmp');
  a.db(0xbd); a.dw(50);

  a.label('sc_cmp');
  a.db(0x3b, 0x2e); a.refAbs16('rm_best_score'); // cmp bp, [rm_best_score]
  a.jbeShort('rv_loop_bridge');
  // Save new best mode!
  a.db(0x89, 0x2e); a.refAbs16('rm_best_score');
  a.db(0x89, 0x0e); a.refAbs16('rm_best_mode');
  a.db(0xa3); a.refAbs16('v_fb_w'); // W (word into low16 of dword)
  a.db(0x89, 0x16); a.refAbs16('v_fb_h'); // H
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x10); // pitch (bytes per scanline)
  a.db(0xa3); a.refAbs16('v_fb_pitch');
  // Save 32-bit PhysBasePtr from ES:[0x2228] -> [v_fb_addr]
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x28);
  a.db(0xa3); a.refAbs16('v_fb_addr');
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x2a);
  a.db(0xa3); a.refAbs16('v_fb_addr_hi');
  a.label('rv_loop_bridge');
  a.jmpNear16('rv_loop');

  a.label('rv_end_scan');
  a.db(0x83, 0x3e); a.refAbs16('rm_best_mode'); a.db(0x00);
  a.jneShort('rv_set_mode');

  // Hardcoded fallback probe: 0x118 (1024x768), 0x115 (800x600), 0x112 (640x480)
  a.label('rm_try_hardcoded');
  a.r16_movSiLabel('hc_modes');
  a.label('hc_lp');
  a.db(0x8b, 0x0c); // mov cx, [si]
  a.db(0x83, 0xc6, 0x02);
  a.db(0x09, 0xc9); // or cx, cx
  a.jeShort('hc_fail');
  a.db(0x56, 0x51);
  a.r16_movAx(0x4f01);
  a.r16_movDi(VBE_MODE_ADDR);
  a.int(0x10);
  a.db(0x59, 0x5e);
  a.db(0x3d, 0x4f, 0x00); a.jneShort('hc_lp');
  a.db(0x26, 0x80, 0x3e); a.dw(VBE_MODE_ADDR + 0x19); a.db(0x20); a.jneShort('hc_lp');
  a.db(0x89, 0x0e); a.refAbs16('rm_best_mode');
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x12); a.db(0xa3); a.refAbs16('v_fb_w');
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x14); a.db(0xa3); a.refAbs16('v_fb_h');
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x10); a.db(0xa3); a.refAbs16('v_fb_pitch');
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x28); a.db(0xa3); a.refAbs16('v_fb_addr');
  a.db(0x26, 0xa1); a.dw(VBE_MODE_ADDR + 0x2a); a.db(0xa3); a.refAbs16('v_fb_addr_hi');
  a.jmpShort('rv_set_mode');
  a.label('hc_fail');
  a.jmpNear16('rm_vbe_fail');

  a.label('rv_set_mode');
  a.r16_movAx(0x4f02);
  a.db(0x8b, 0x1e); a.refAbs16('rm_best_mode'); // mov bx, [rm_best_mode]
  a.db(0x81, 0xcb); a.dw(0x4000); // or bx, 0x4000 (enable Linear Framebuffer!)
  a.int(0x10);
  a.ret();

  a.label('hc_modes');
  a.dw(0x0118, 0x0115, 0x0112, 0x0000);

  // ---- PS/2 Mouse Init in Real Mode (polling, bounded timeouts) ----
  a.label('rm_ps2_init');
  a.call16('rm_pw'); a.r16_movAl(0xa8); a.outPortAl(0x64);
  a.call16('rm_pw'); a.r16_movAl(0x20); a.outPortAl(0x64);
  a.call16('rm_pr'); a.inAlPort(0x60);
  a.andAlImm(0xdd); // disable IRQ12 + enable mouse clock
  a.r16_pushAx();
  a.call16('rm_pw'); a.r16_movAl(0x60); a.outPortAl(0x64);
  a.call16('rm_pw'); a.r16_popAx(); a.outPortAl(0x60);
  a.r16_movAl(0xf6); a.call16('rm_mw'); a.call16('rm_pr'); a.inAlPort(0x60);
  a.r16_movAl(0xf4); a.call16('rm_mw'); a.call16('rm_pr'); a.inAlPort(0x60);
  // Flush any leftover bytes in PS/2 output buffer
  a.r16_movCx(16);
  a.label('rm_flush');
  a.inAlPort(0x64); a.testAlImm(0x01); a.jeShort('rm_fl_done');
  a.inAlPort(0x60); a.db(0xe2); a.refRel8('rm_flush');
  a.label('rm_fl_done');
  a.ret();

  a.label('rm_mw');
  a.r16_pushAx(); a.call16('rm_pw'); a.r16_movAl(0xd4); a.outPortAl(0x64);
  a.call16('rm_pw'); a.r16_popAx(); a.outPortAl(0x60); a.ret();

  a.label('rm_pw');
  a.r16_pushCx(); a.r16_movCx(0x4000);
  a.label('rpw_l'); a.inAlPort(0x64); a.testAlImm(0x02); a.jeShort('rpw_o');
  a.db(0xe2); a.refRel8('rpw_l'); a.label('rpw_o'); a.r16_popCx(); a.ret();

  a.label('rm_pr');
  a.r16_pushCx(); a.r16_movCx(0x4000);
  a.label('rpr_l'); a.inAlPort(0x64); a.testAlImm(0x01); a.jneShort('rpr_o');
  a.db(0xe2); a.refRel8('rpr_l'); a.label('rpr_o'); a.r16_popCx(); a.ret();

  // =========================================================================
  // 32-BIT PROTECTED MODE HD TRUECOLOR DESKTOP ENGINE
  // =========================================================================
  a.align(16);
  a.label('pm32_entry');
  a.movImm(EAX, 0x10);
  a.db(0x8e, 0xd8); // mov ds, ax
  a.db(0x8e, 0xc0); // mov es, ax
  a.db(0x8e, 0xd0); // mov ss, ax
  a.db(0x8e, 0xe0); // mov fs, ax
  a.db(0x8e, 0xe8); // mov gs, ax
  a.db(0xbc); a.dd(0x00090000); // mov esp, 0x00090000
  a.cld();

  // Compute dynamic HD layout from v_fb_w / v_fb_h
  a.call32('compute_layout');

  // Center mouse pointer
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.movMemR('v_mx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.movMemR('v_my', EAX);

  // Build crisp HD Boot Splash Screen (obsidian + circular emblem + smooth pill progress)
  a.call32('draw_boot_splash');

  // Generate smooth HD alpine wallpaper into WALL_BUF
  a.call32('build_wallpaper');

  // Read initial RTC minute so clock tracks live changes
  a.call32('read_rtc_hhmm');
  a.movMemR('v_last_min', ECX);

  // First HD frame!
  a.call32('render_frame');

  // ---- Main Non-Blocking PS/2 Mouse + Keyboard + RTC Event Loop ----
  a.label('pm_loop');
  a.inAlPort(0x64);
  a.testAlImm(0x01);
  a.je32('pm_check_rtc');
  a.testAlImm(0x20);
  a.je32('pm_kbd_byte');
  // Mouse byte!
  a.inAlPort(0x60);
  a.call32('handle_mouse_byte');
  a.jmp32('pm_loop');

  a.label('pm_kbd_byte');
  a.inAlPort(0x60);
  a.call32('handle_kbd_byte');
  a.jmp32('pm_loop');

  a.label('pm_check_rtc');
  a.movRMem(EAX, 'v_poll_cnt');
  a.incR(EAX);
  a.movMemR('v_poll_cnt', EAX);

  // Drive live Snake game tick when Games window (v_sel=2) is open and playing
  a.cmpByteMemImm('v_win_open', 1); a.jne32('pm_skip_game');
  a.cmpByteMemImm('v_dash_open', 0); a.jne32('pm_skip_game');
  a.cmpByteMemImm('v_sel', 2); a.jne32('pm_skip_game');
  a.cmpByteMemImm('v_sn_state', 1); a.jne32('pm_skip_game');
  a.movRMem(EBX, 'v_sn_cnt'); a.incR(EBX); a.movMemR('v_sn_cnt', EBX);
  a.cmpRImm(EBX, 0x160000); a.jb32('pm_skip_game');
  a.movMemImm('v_sn_cnt', 0);
  a.call32('snake_tick');
  a.call32('draw_snake_board_live');

  a.label('pm_skip_game');
  a.movRMem(EAX, 'v_poll_cnt');
  a.andRImm(EAX, 0x3ffff);
  a.jne32('pm_loop');
  a.call32('read_rtc_hhmm');
  a.movRMem(EAX, 'v_last_min');
  a.cmpRR(ECX, EAX);
  a.je32('pm_loop');
  a.movMemR('v_last_min', ECX);
  a.call32('draw_topbar');
  a.call32('blit_topbar');
  a.movRMem(EAX, 'v_old_my');
  a.cmpRImm(EAX, 36);
  a.jae32('pm_loop');
  a.call32('draw_cursor_vram');
  a.jmp32('pm_loop');

  // =========================================================================
  // LAYOUT CALCULATOR (adapts cleanly to 1280x720, 1024x768, 800x600, 640x480)
  // =========================================================================
  a.label('compute_layout');
  // Slim floating taskbar: w=342, h=54, centered bottom
  a.movRMem(EAX, 'v_fb_w');
  a.subRImm(EAX, 342);
  a.shrR(EAX, 1);
  a.movMemR('v_dock_x', EAX);
  a.movRMem(EAX, 'v_fb_h');
  a.subRImm(EAX, 68);
  a.movMemR('v_dock_y', EAX);

  // Tall Startup Menu: x=18, y=44, w=296, h = H - 116 (fits all 6 apps even at 640x480)
  a.movMemImm('v_menu_x', 18);
  a.movMemImm('v_menu_y', 44);
  a.movMemImm('v_menu_w', 296);
  a.movRMem(EAX, 'v_fb_h');
  a.subRImm(EAX, 116);
  a.movMemR('v_menu_h', EAX);

  // Floating Window (Normal vs Fullscreen via calc_win_rect)
  a.call32('calc_win_rect');
  a.ret();

  a.label('calc_win_rect');
  a.cmpByteMemImm('v_max', 1);
  a.jne32('cwr_norm');
  a.movMemImm('v_win_x', 12);
  a.movMemImm('v_win_y', 44);
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 24); a.movMemR('v_win_w', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.subRImm(EAX, 122); a.movMemR('v_win_h', EAX);
  a.ret();
  a.label('cwr_norm');
  a.movImm(EAX, 560);
  a.movRMem(EBX, 'v_fb_w');
  a.subRImm(EBX, 40);
  a.cmpRR(EAX, EBX);
  a.jle32('cl_w_ok');
  a.movRR(EAX, EBX);
  a.label('cl_w_ok');
  a.movMemR('v_win_w', EAX);
  a.movRMem(EBX, 'v_fb_w');
  a.subRR(EBX, EAX);
  a.shrR(EBX, 1);
  a.movMemR('v_win_x', EBX);

  a.movImm(EAX, 380);
  a.movRMem(EBX, 'v_fb_h');
  a.subRImm(EBX, 130);
  a.cmpRR(EAX, EBX);
  a.jle32('cl_h_ok');
  a.movRR(EAX, EBX);
  a.label('cl_h_ok');
  a.movMemR('v_win_h', EAX);
  a.movRMem(EBX, 'v_fb_h');
  a.subRImm(EBX, 112); // topbar 36 + dock area 76
  a.subRR(EBX, EAX);
  a.shrR(EBX, 1);
  a.addRImm(EBX, 36);
  a.movMemR('v_win_y', EBX);
  a.ret();

  // =========================================================================
  // HD BOOT SPLASH SCREEN (obsidian + smooth circular emblem + pill progress)
  // =========================================================================
  a.label('draw_boot_splash');
  a.movMemImm('v_tmax_x', 9999);
  // Clear BACK_BUF to obsidian #07090E
  a.movImm(EDI, BACK_BUF);
  a.movRMem(EAX, 'v_fb_w');
  a.movRMem(EBX, 'v_fb_h');
  a.imulRR(EAX, EBX);
  a.movRR(ECX, EAX);
  a.movImm(EAX, 0x07090e);
  a.repStosd();

  // Centered smooth rounded emblem card (76x76, r=22)
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 38); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.subRImm(EAX, 100); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 76); a.movMemImm('v_rh', 76); a.movMemImm('v_rr', 22);
  a.movMemImm('v_rc', 0x1e2533); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.incR(EAX); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_ry'); a.incR(EAX); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 74); a.movMemImm('v_rh', 74); a.movMemImm('v_rr', 21);
  a.movMemImm('v_rc', 0x121722); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');

  // Emblem top horizon pill (white) + bottom accent pill
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 20); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.subRImm(EAX, 70); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 40); a.movMemImm('v_rh', 7); a.movMemImm('v_rr', 3);
  a.movMemImm('v_rc', 0xf8fafc); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.subRImm(EAX, 56); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rc', accentRgb);
  a.call32('fill_round_rect');

  // Title "Foggy Book OS" at crisp 2x scale centered below emblem (13 chars * 16 = 208px)
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 104); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.subRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xf8fafc);
  a.movLabel(ESI, 'str_boot_title');
  a.call32('draw_text_2x');

  // Subtitle "Starting HD desktop" or "Updating OS 1.2 (data kept)"
  a.cmpByteMemImm('v_boot_upd', 1);
  a.jne32('bs_sub_norm');
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 108); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.addRImm(EAX, 36); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0x60a5fa);
  a.movLabel(ESI, 'str_boot_upd');
  a.jmp32('bs_sub_go');
  a.label('bs_sub_norm');
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 76); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.addRImm(EAX, 36); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0x64748b);
  a.movLabel(ESI, 'str_boot_sub');
  a.label('bs_sub_go');
  a.call32('draw_text');

  // Smooth anti-aliased pill track (240x10, r=5)
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 120); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.addRImm(EAX, 68); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 240); a.movMemImm('v_rh', 10); a.movMemImm('v_rr', 5);
  a.movMemImm('v_rc', 0x1e2533); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.call32('blit_backbuf');

  // Animate progress fill smoothly using dirty-rect blit (only 9 KB/step instead of 3.6 MB!)
  a.movMemImm('v_tmp_i', 24);
  a.label('bs_anim');
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 120); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.addRImm(EAX, 68); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_tmp_i'); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 10); a.movMemImm('v_rr', 5);
  a.movMemImm('v_rc', accentRgb); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.call32('blit_rect');
  a.movImm(ECX, 0x0c0000);
  a.label('bs_delay'); a.decR(ECX); a.jne32('bs_delay');
  a.movRMem(EAX, 'v_tmp_i');
  a.addRImm(EAX, 24);
  a.movMemR('v_tmp_i', EAX);
  a.cmpRImm(EAX, 240);
  a.jle32('bs_anim');
  a.ret();

  // =========================================================================
  // TRUECOLOR 16.7M-COLOR MISTY ALPINE WALLPAPER GENERATOR -> WALL_BUF
  // =========================================================================
  a.label('build_wallpaper');
  // Wallpaper preset palettes (v_wall: 0=Lake/Ridge, 1=Aurora Fjord, 2=Golden Sunset)
  a.cmpByteMemImm('v_wall', 1);
  a.je32('bw_aurora');
  a.cmpByteMemImm('v_wall', 2);
  a.je32('bw_sunset');

  a.cmpByteMemImm('v_theme', 0);
  a.jne32('bw_dark_cols');
  a.movMemImm('v_c_sky0', 0xdbeafe); // misty pale morning top
  a.movMemImm('v_c_sky1', 0xf1f5f9); // soft fog horizon
  a.movMemImm('v_c_mtn0', 0x64748b); // far ridge slate
  a.movMemImm('v_c_mtn1', 0x334155); // near ridge deep blue-slate
  a.movMemImm('v_c_lak0', 0x94a3b8); // upper lake
  a.movMemImm('v_c_lak1', 0x334155); // deep lake
  a.movMemImm('v_c_fog',  0xf8fafc); // white mist
  a.jmp32('bw_go');
  a.label('bw_dark_cols');
  a.movMemImm('v_c_sky0', 0x090d16); // twilight obsidian top
  a.movMemImm('v_c_sky1', 0x1e293b); // dusky slate horizon
  a.movMemImm('v_c_mtn0', 0x1e293b); // far ridge
  a.movMemImm('v_c_mtn1', 0x0b1120); // near ridge
  a.movMemImm('v_c_lak0', 0x172033); // upper lake
  a.movMemImm('v_c_lak1', 0x060a12); // deep water
  a.movMemImm('v_c_fog',  0x334155); // cool mist
  a.jmp32('bw_go');

  a.label('bw_aurora');
  a.movMemImm('v_c_sky0', 0x042f2e); // deep fjord teal
  a.movMemImm('v_c_sky1', 0x10b981); // emerald aurora glow
  a.movMemImm('v_c_mtn0', 0x0f766e); // teal ridge
  a.movMemImm('v_c_mtn1', 0x082f49); // dark navy foreground
  a.movMemImm('v_c_lak0', 0x0d9488); // shimmering lake
  a.movMemImm('v_c_lak1', 0x041d2e); // deep fjord water
  a.movMemImm('v_c_fog',  0x5eead4); // soft aurora mist
  a.jmp32('bw_go');

  a.label('bw_sunset');
  a.movMemImm('v_c_sky0', 0x3b1d5e); // twilight violet top
  a.movMemImm('v_c_sky1', 0xfb923c); // warm sunrise horizon
  a.movMemImm('v_c_mtn0', 0x9a3412); // warm distant ridge
  a.movMemImm('v_c_mtn1', 0x1e1b4b); // deep dusk silhouette
  a.movMemImm('v_c_lak0', 0xd97706); // amber reflection
  a.movMemImm('v_c_lak1', 0x1e1b4b); // twilight water
  a.movMemImm('v_c_fog',  0xfed7aa); // peach mist
  a.label('bw_go');

  // horizon = H * 66 / 100
  a.movRMem(EAX, 'v_fb_h');
  a.imulRImm(EAX, 66);
  a.cdq();
  a.movImm(EBX, 100);
  a.idivR(EBX);
  a.movMemR('v_horizon', EAX);

  // 1. Draw smooth vertical sky + lake gradient row by row
  a.xorRR(EDX, EDX); // y = 0
  a.movImm(EDI, WALL_BUF);
  a.label('bw_row');
  a.movRMem(EBX, 'v_horizon');
  a.cmpRR(EDX, EBX);
  a.jae32('bw_lake_grad');
  // Sky lerp: t = y * 255 / horizon
  a.movRR(EAX, EDX);
  a.imulRImm(EAX, 255);
  a.push(EDX);
  a.cdq();
  a.idivR(EBX);
  a.movRR(ECX, EAX); // ECX = alpha (0..255)
  a.pop(EDX);
  a.movRMem(EAX, 'v_c_sky0');
  a.movRMem(EBX, 'v_c_sky1');
  a.call32('lerp_rgb'); // EAX = blended color
  a.jmp32('bw_fill_row');

  a.label('bw_lake_grad');
  // Lake lerp: t = (y - horizon) * 255 / (H - horizon)
  a.movRR(EAX, EDX);
  a.subRR(EAX, EBX);
  a.imulRImm(EAX, 255);
  a.movRMem(ECX, 'v_fb_h');
  a.subRR(ECX, EBX);
  a.push(EDX);
  a.cdq();
  a.idivR(ECX);
  a.movRR(ECX, EAX);
  a.pop(EDX);
  a.movRMem(EAX, 'v_c_lak0');
  a.movRMem(EBX, 'v_c_lak1');
  a.call32('lerp_rgb');
  // Subtle lake shimmer on every 3rd line
  a.push(EDX);
  a.andRImm(EDX, 3);
  a.jne32('bw_no_shim');
  a.movRMem(EBX, 'v_c_fog');
  a.movImm(ECX, 14);
  a.call32('lerp_rgb');
  a.label('bw_no_shim');
  a.pop(EDX);

  a.label('bw_fill_row');
  a.movRMem(ECX, 'v_fb_w');
  a.repStosd();
  a.incR(EDX);
  a.movRMem(EAX, 'v_fb_h');
  a.cmpRR(EDX, EAX);
  a.jb32('bw_row');

  // 2. Soft radial sun/moon glow circle in upper-right sky
  a.movRMem(EAX, 'v_fb_w');
  a.imulRImm(EAX, 72); a.cdq(); a.movImm(EBX, 100); a.idivR(EBX);
  a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_fb_h');
  a.imulRImm(EAX, 24); a.cdq(); a.movImm(EBX, 100); a.idivR(EBX);
  a.movMemR('v_cy', EAX);
  a.movMemImm('v_rc', 0xffffff);
  a.movMemImm('v_cr', 110); a.movMemImm('v_ra', 16); a.call32('fill_circle_wall');
  a.movMemImm('v_cr', 58);  a.movMemImm('v_ra', 28); a.call32('fill_circle_wall');
  a.movMemImm('v_cr', 26);  a.movMemImm('v_ra', 90); a.call32('fill_circle_wall');

  // 3. Draw smooth far mountain ridge (column-by-column interpolated!)
  a.movLabel(ESI, 'tbl_ridge_far');
  a.movRMem(EAX, 'v_c_mtn0'); a.movMemR('v_rc', EAX);
  a.call32('draw_ridge_wall');

  // 4. Horizontal mist fog band across mountain base
  a.movRMem(EAX, 'v_horizon');
  a.subRImm(EAX, 85);
  a.movMemR('v_tmp_y', EAX);
  a.xorRR(EDX, EDX);
  a.label('bw_fog_l');
  a.movRMem(EAX, 'v_tmp_y'); a.addRR(EAX, EDX);
  a.cmpRImm(EAX, 0); a.jl32('bw_fog_n');
  a.movRMem(EBX, 'v_horizon'); a.cmpRR(EAX, EBX); a.jge32('bw_fog_d');
  // alpha peaks near horizon: EDX * 110 / 85
  a.push(EDX);
  a.movRR(EAX, EDX); a.imulRImm(EAX, 110); a.cdq(); a.movImm(EBX, 85); a.idivR(EBX);
  a.movMemR('v_ra', EAX);
  a.pop(EDX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRR(EAX, EDX);
  a.movRMem(EBX, 'v_fb_w'); a.imulRR(EAX, EBX); a.shlR(EAX, 2);
  a.addRImm(EAX, WALL_BUF);
  a.movRR(EDI, EAX);
  a.movRMem(ECX, 'v_fb_w');
  a.label('bw_fog_px');
  a.movRPtr(EAX, EDI);
  a.movRMem(EBX, 'v_c_fog');
  a.push(ECX);
  a.movRMem(ECX, 'v_ra');
  a.call32('lerp_rgb');
  a.pop(ECX);
  a.movPtrR(EDI, EAX);
  a.addRImm(EDI, 4);
  a.decR(ECX);
  a.jne32('bw_fog_px');
  a.label('bw_fog_n');
  a.incR(EDX);
  a.cmpRImm(EDX, 85);
  a.jb32('bw_fog_l');
  a.label('bw_fog_d');

  // 5. Draw smooth near mountain ridge
  a.movLabel(ESI, 'tbl_ridge_near');
  a.movRMem(EAX, 'v_c_mtn1'); a.movMemR('v_rc', EAX);
  a.call32('draw_ridge_wall');
  a.ret();

  // ---- Draw smooth interpolated ridge column-by-column into WALL_BUF ----
  // Input: ESI = uint16[129] normalized heights (0..1000), v_rc = color
  a.label('draw_ridge_wall');
  a.xorRR(ECX, ECX); // x = 0
  a.label('dr_col');
  a.movRMem(EAX, 'v_fb_w');
  a.cmpRR(ECX, EAX);
  a.jae32('dr_done');

  // pos = x * 128 / W  -> idx = pos, sub-frac handled smoothly via interpolation!
  a.push(ECX);
  a.movRR(EAX, ECX);
  a.shlR(EAX, 7); // * 128
  a.cdq();
  a.movRMem(EBX, 'v_fb_w');
  a.idivR(EBX); // EAX = idx (0..127), EDX = rem
  a.push(EDX);
  a.push(ESI);
  a.shlR(EAX, 1); // word offset
  a.addRR(ESI, EAX);
  a.movzxRWordPtr(EAX, ESI); // h0
  a.addRImm(ESI, 2);
  a.movzxRWordPtr(EBX, ESI); // h1
  a.pop(ESI);
  a.pop(EDX);
  // h = h0 + (h1 - h0) * rem / W
  a.subRR(EBX, EAX);
  a.imulRR(EBX, EDX);
  a.push(EAX);
  a.movRR(EAX, EBX);
  a.cdq();
  a.movRMem(EBX, 'v_fb_w');
  a.idivR(EBX);
  a.pop(EBX);
  a.addRR(EAX, EBX); // EAX = smooth height 0..1000
  // y_top = EAX * H / 1000
  a.movRMem(EBX, 'v_fb_h');
  a.imulRR(EAX, EBX);
  a.cdq();
  a.movImm(EBX, 1000);
  a.idivR(EBX);
  a.pop(ECX); // x

  // Fill column from y = y_top to y = horizon - 1 using fast stride addition (zero imul in loop!)
  a.movRMem(EBX, 'v_horizon');
  a.cmpRR(EAX, EBX);
  a.jge32('dr_next');
  a.push(ECX);
  a.movRR(EDX, EBX); a.subRR(EDX, EAX); // EDX = pixel count in column
  a.movRMem(EBX, 'v_fb_w');
  a.imulRR(EAX, EBX);
  a.addRR(EAX, ECX);
  a.shlR(EAX, 2);
  a.addRImm(EAX, WALL_BUF);
  a.movRR(EDI, EAX);
  a.shlR(EBX, 2); // EBX = row byte stride (W * 4)
  a.movRMem(EAX, 'v_rc');
  a.label('dr_vy');
  a.movPtrR(EDI, EAX);
  a.addRR(EDI, EBX);
  a.decR(EDX);
  a.jne32('dr_vy');
  a.pop(ECX);

  a.label('dr_next');
  a.incR(ECX);
  a.jmp32('dr_col');
  a.label('dr_done');
  a.ret();

  // ---- Helper: fill smooth anti-aliased circle into WALL_BUF (v_cx, v_cy, v_cr, v_rc, v_ra) ----
  a.label('fill_circle_wall');
  a.movRMem(EAX, 'v_cy'); a.movRMem(EBX, 'v_cr'); a.subRR(EAX, EBX);
  a.movMemR('v_tmp_y', EAX);
  a.movRMem(EAX, 'v_cr'); a.imulRR(EAX, EAX); a.movMemR('v_r2', EAX);
  a.movRMem(EDX, 'v_tmp_y'); // y
  a.label('fcw_y');
  a.movRMem(EAX, 'v_cy'); a.movRMem(EBX, 'v_cr'); a.addRR(EAX, EBX);
  a.cmpRR(EDX, EAX); a.jg32('fcw_done');
  a.cmpRImm(EDX, 0); a.jl32('fcw_ny');
  a.movRMem(EBX, 'v_fb_h'); a.cmpRR(EDX, EBX); a.jge32('fcw_done');

  a.movRMem(ECX, 'v_cx'); a.movRMem(EBX, 'v_cr'); a.subRR(ECX, EBX); // x
  a.label('fcw_x');
  a.movRMem(EAX, 'v_cx'); a.movRMem(EBX, 'v_cr'); a.addRR(EAX, EBX);
  a.cmpRR(ECX, EAX); a.jg32('fcw_ny');
  a.cmpRImm(ECX, 0); a.jl32('fcw_nx');
  a.movRMem(EBX, 'v_fb_w'); a.cmpRR(ECX, EBX); a.jge32('fcw_ny');

  // dx^2 + dy^2 <= r^2 ?
  a.movRR(EAX, ECX); a.movRMem(EBX, 'v_cx'); a.subRR(EAX, EBX); a.imulRR(EAX, EAX);
  a.push(EAX);
  a.movRR(EAX, EDX); a.movRMem(EBX, 'v_cy'); a.subRR(EAX, EBX); a.imulRR(EAX, EAX);
  a.pop(EBX); a.addRR(EAX, EBX); // d2
  a.movRMem(EBX, 'v_r2');
  a.cmpRR(EAX, EBX); a.jg32('fcw_nx');

  // Blend into WALL_BUF pixel
  a.push(ECX); a.push(EDX);
  a.movRR(EAX, EDX); a.movRMem(EBX, 'v_fb_w'); a.imulRR(EAX, EBX); a.addRR(EAX, ECX); a.shlR(EAX, 2);
  a.addRImm(EAX, WALL_BUF); a.movRR(EDI, EAX);
  a.movRPtr(EAX, EDI);
  a.movRMem(EBX, 'v_rc');
  a.movRMem(ECX, 'v_ra');
  a.call32('lerp_rgb');
  a.movPtrR(EDI, EAX);
  a.pop(EDX); a.pop(ECX);

  a.label('fcw_nx'); a.incR(ECX); a.jmp32('fcw_x');
  a.label('fcw_ny'); a.incR(EDX); a.jmp32('fcw_y');
  a.label('fcw_done'); a.ret();

  // =========================================================================
  // FULL HD FRAME RENDERER (Wallpaper -> TopBar -> Menu/Window -> Slim Dock -> Cursor -> VRAM)
  // =========================================================================
  a.label('render_frame');
  // 1. Copy cached alpine HD wallpaper from WALL_BUF -> BACK_BUF
  a.movImm(ESI, WALL_BUF);
  a.movImm(EDI, BACK_BUF);
  a.movRMem(EAX, 'v_fb_w');
  a.movRMem(EBX, 'v_fb_h');
  a.imulRR(EAX, EBX);
  a.movRR(ECX, EAX);
  a.repMovsd();

  // 2. Refresh theme UI colors
  a.cmpByteMemImm('v_theme', 0);
  a.jne32('rf_dark');
  a.movMemImm('v_glass', 0xffffff);
  a.movMemImm('v_glass_a', 214);
  a.movMemImm('v_card', 0xf8fafc);
  a.movMemImm('v_hdr', 0xeef2f7);
  a.movMemImm('v_bdr', 0xcbd5e1);
  a.movMemImm('v_ink', 0x0f172a);
  a.movMemImm('v_muted', 0x64748b);
  a.movMemImm('v_idle', 0xe2e8f0);
  a.jmp32('rf_draw');
  a.label('rf_dark');
  a.movMemImm('v_glass', 0x0f172a);
  a.movMemImm('v_glass_a', 216);
  a.movMemImm('v_card', 0x111827);
  a.movMemImm('v_hdr', 0x1e293b);
  a.movMemImm('v_bdr', 0x334155);
  a.movMemImm('v_ink', 0xf1f5f9);
  a.movMemImm('v_muted', 0x94a3b8);
  a.movMemImm('v_idle', 0x1e293b);

  a.label('rf_draw');
  a.call32('draw_topbar');
  a.cmpByteMemImm('v_dash_open', 1);
  a.jne32('rf_chk_win');
  a.call32('draw_startup_menu');
  a.jmp32('rf_dock');
  a.label('rf_chk_win');
  a.cmpByteMemImm('v_win_open', 1);
  a.jne32('rf_dock');
  a.call32('draw_window');
  a.label('rf_dock');
  a.call32('draw_taskbar');
  a.cmpByteMemImm('v_upd_open', 1);
  a.jne32('rf_no_upd');
  a.call32('draw_update_modal');
  a.label('rf_no_upd');
  // Keep BACK_BUF permanently cursor-free so mouse movement only patches 14x20 pixels on VRAM!
  a.call32('blit_backbuf');
  a.movRMem(EAX, 'v_mx'); a.movMemR('v_old_mx', EAX);
  a.movRMem(EAX, 'v_my'); a.movMemR('v_old_my', EAX);
  a.call32('draw_cursor_vram');
  a.ret();

  // ---- Copy BACK_BUF -> Real Linear Framebuffer VRAM (respects pitch!) ----
  a.label('blit_backbuf');
  a.movImm(ESI, BACK_BUF);
  a.movRMem(EDI, 'v_fb_addr');
  a.movRMem(EDX, 'v_fb_h');
  a.movRMem(EBX, 'v_fb_pitch');
  a.label('bb_row');
  a.push(EDI);
  a.movRMem(ECX, 'v_fb_w');
  a.repMovsd();
  a.pop(EDI);
  a.addRR(EDI, EBX);
  a.decR(EDX);
  a.jne32('bb_row');
  a.ret();

  // ---- Fast Partial Blit: only top bar (36 rows) for RTC clock ticks ----
  a.label('blit_topbar');
  a.movImm(ESI, BACK_BUF);
  a.movRMem(EDI, 'v_fb_addr');
  a.movImm(EDX, 36);
  a.movRMem(EBX, 'v_fb_pitch');
  a.label('bt_row');
  a.push(EDI);
  a.movRMem(ECX, 'v_fb_w');
  a.repMovsd();
  a.pop(EDI);
  a.addRR(EDI, EBX);
  a.decR(EDX);
  a.jne32('bt_row');
  a.ret();

  // ---- Fast Partial Blit: only (v_rx, v_ry, v_rw, v_rh) for boot bar & dirty rects ----
  a.label('blit_rect');
  a.push(ESI); a.push(EDI); a.push(EBX); a.push(ECX); a.push(EDX);
  a.xorRR(EDX, EDX);
  a.label('br_row');
  a.movRMem(EBX, 'v_rh'); a.cmpRR(EDX, EBX); a.jae32('br_done');
  a.movRMem(EAX, 'v_ry'); a.addRR(EAX, EDX);
  a.cmpRImm(EAX, 0); a.jl32('br_next');
  a.movRMem(EBX, 'v_fb_h'); a.cmpRR(EAX, EBX); a.jge32('br_done');
  // ESI = BACK_BUF + (y * W + rx) * 4
  a.push(EAX);
  a.movRMem(EBX, 'v_fb_w'); a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_rx'); a.addRR(EAX, EBX); a.shlR(EAX, 2);
  a.addRImm(EAX, BACK_BUF); a.movRR(ESI, EAX);
  // EDI = v_fb_addr + y * pitch + rx * 4
  a.pop(EAX);
  a.movRMem(EBX, 'v_fb_pitch'); a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_rx'); a.shlR(EBX, 2); a.addRR(EAX, EBX);
  a.movRMem(EBX, 'v_fb_addr'); a.addRR(EAX, EBX); a.movRR(EDI, EAX);
  a.movRMem(ECX, 'v_rw');
  a.repMovsd();
  a.label('br_next');
  a.incR(EDX);
  a.jmp32('br_row');
  a.label('br_done');
  a.pop(EDX); a.pop(ECX); a.pop(EBX); a.pop(EDI); a.pop(ESI);
  a.ret();

  // ---- Top Frosted Glass Menu Bar (h=36) ----
  a.label('draw_topbar');
  a.movMemImm('v_tmax_x', 9999);
  a.movMemImm('v_rx', 0); a.movMemImm('v_ry', 0);
  a.movRMem(EAX, 'v_fb_w'); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 36); a.movMemImm('v_rr', 0);
  a.movRMem(EAX, 'v_glass'); a.movMemR('v_rc', EAX);
  a.movRMem(EAX, 'v_glass_a'); a.movMemR('v_ra', EAX);
  a.call32('fill_round_rect');
  // 1px bottom hairline
  a.movMemImm('v_ry', 35); a.movMemImm('v_rh', 1);
  a.movRMem(EAX, 'v_bdr'); a.movMemR('v_rc', EAX);
  a.movMemImm('v_ra', 160);
  a.call32('fill_round_rect');

  // Hamburger Home pill button (left: x=12, y=6, w=96, h=24, r=12)
  a.cmpByteMemImm('v_dash_open', 1);
  a.jne32('tb_hm_idle');
  a.movMemImm('v_rx', 12); a.movMemImm('v_ry', 6);
  a.movMemImm('v_rw', 96); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_rc', EAX);
  a.movMemImm('v_ra', 240);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_card'); a.movMemR('v_tc', EAX);
  a.jmp32('tb_hm_draw');
  a.label('tb_hm_idle');
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.label('tb_hm_draw');
  // 3 smooth rounded hamburger bars
  a.movMemImm('v_rx', 22); a.movMemImm('v_rw', 13); a.movMemImm('v_rh', 2); a.movMemImm('v_rr', 1);
  a.movRMem(EAX, 'v_tc'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 255);
  a.movMemImm('v_ry', 13); a.call32('fill_round_rect');
  a.movMemImm('v_ry', 17); a.call32('fill_round_rect');
  a.movMemImm('v_ry', 21); a.call32('fill_round_rect');
  // Brand label "FOGI OS"
  a.movMemImm('v_tx', 42); a.movMemImm('v_ty', 10);
  a.movLabel(ESI, 'str_brand');
  a.call32('draw_text');

  // OS Version & Update trigger next to brand (x=118)
  a.movMemImm('v_tx', 118); a.movMemImm('v_ty', 10);
  a.cmpByteMemImm('v_os_ver', 11);
  a.jae32('tb_ver_11');
  a.movMemImm('v_tc', 0xd97706);
  a.movLabel(ESI, 'str_v10_upd');
  a.jmp32('tb_ver_go');
  a.label('tb_ver_11');
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'str_v11');
  a.label('tb_ver_go');
  a.call32('draw_text');

  // Top-right Wi-Fi Connection pill button ("Wi-Fi:ON" / "Connect") at x=W-240, y=6, w=84, h=24, r=12
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 240); a.movMemR('v_rx', EAX);
  a.movMemImm('v_ry', 6); a.movMemImm('v_rw', 84); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 12);
  a.cmpByteMemImm('v_os_ver', 11); a.jb32('tb_wf_lk');
  a.cmpByteMemImm('v_wifi_on', 1); a.jne32('tb_wf_off');
  a.movMemImm('v_rc', 0x059669); a.movMemImm('v_ra', 240);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 230); a.movMemR('v_tx', EAX);
  a.movMemImm('v_ty', 10); a.movMemImm('v_tc', 0xffffff);
  a.movLabel(ESI, 'str_tb_wfon'); a.call32('draw_text');
  a.jmp32('tb_theme_pill');
  a.label('tb_wf_off');
  a.movMemImm('v_rc', 0xe11d48); a.movMemImm('v_ra', 240);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 226); a.movMemR('v_tx', EAX);
  a.movMemImm('v_ty', 10); a.movMemImm('v_tc', 0xffffff);
  a.movLabel(ESI, 'str_tb_wfcon'); a.call32('draw_text');
  a.jmp32('tb_theme_pill');
  a.label('tb_wf_lk');
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 210);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 220); a.movMemR('v_tx', EAX);
  a.movMemImm('v_ty', 10); a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'str_tb_wflk'); a.call32('draw_text');

  // Top-right theme pill ("Dark" / "Light") at x=W-148, y=6, w=68, h=24, r=12
  a.label('tb_theme_pill');
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 148); a.movMemR('v_rx', EAX);
  a.movMemImm('v_ry', 6); a.movMemImm('v_rw', 68); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 210);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 134); a.movMemR('v_tx', EAX);
  a.movMemImm('v_ty', 10);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.cmpByteMemImm('v_theme', 0);
  a.jne32('tb_lbl_lt');
  a.movLabel(ESI, 'str_dark');
  a.jmp32('tb_lbl_go');
  a.label('tb_lbl_lt');
  a.movLabel(ESI, 'str_light');
  a.label('tb_lbl_go');
  a.call32('draw_text');

  // Live CMOS RTC clock at top right ("HH:MM")
  a.call32('read_rtc_hhmm'); // EBX=hour, ECX=min
  a.push(ECX);
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 62); a.movMemR('v_tx', EAX);
  a.movMemImm('v_ty', 10);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movRR(EAX, EBX); a.call32('draw_2digits');
  a.movMemImm('v_ch', 58); a.call32('draw_char_step'); // ':'
  a.pop(EAX); a.call32('draw_2digits');
  a.ret();

  // ---- Tall Full-Height Startup Menu (OPEN BY DEFAULT) with Circular Icons & Top-Left Power Off ----
  a.label('draw_startup_menu');
  // Strict text clip inside menu width
  a.movRMem(EAX, 'v_menu_x'); a.movRMem(EBX, 'v_menu_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 12);
  a.movMemR('v_tmax_x', EAX);
  // Soft drop shadow
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 4); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.addRImm(EAX, 8); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_menu_w'); a.movMemR('v_rw', EAX);
  a.movRMem(EAX, 'v_menu_h'); a.movMemR('v_rh', EAX);
  a.movMemImm('v_rr', 22); a.movMemImm('v_rc', 0x000000); a.movMemImm('v_ra', 55);
  a.call32('fill_round_rect');

  // Outer border
  a.movRMem(EAX, 'v_menu_x'); a.decR(EAX); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.decR(EAX); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_menu_w'); a.addRImm(EAX, 2); a.movMemR('v_rw', EAX);
  a.movRMem(EAX, 'v_menu_h'); a.addRImm(EAX, 2); a.movMemR('v_rh', EAX);
  a.movMemImm('v_rr', 23); a.movRMem(EAX, 'v_bdr'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 175);
  a.call32('fill_round_rect');

  // Frosted glass body
  a.movRMem(EAX, 'v_menu_x'); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_menu_w'); a.movMemR('v_rw', EAX);
  a.movRMem(EAX, 'v_menu_h'); a.movMemR('v_rh', EAX);
  a.movMemImm('v_rr', 22); a.movRMem(EAX, 'v_glass'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 232);
  a.call32('fill_round_rect');

  // Header divider line
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 14); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.addRImm(EAX, 52); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_menu_w'); a.subRImm(EAX, 28); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 1); a.movMemImm('v_rr', 0);
  a.movRMem(EAX, 'v_bdr'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 140);
  a.call32('fill_round_rect');

  // TOP LEFT: Smooth pill POWER OFF button (rose/red, x=menu_x+14, y=menu_y+12, w=114, h=30, r=15)
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 14); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.addRImm(EAX, 12); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 114); a.movMemImm('v_rh', 30); a.movMemImm('v_rr', 15);
  a.movMemImm('v_rc', 0xf43f5e); a.movMemImm('v_ra', 240);
  a.call32('fill_round_rect');
  // Small white circle power dot on button
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 29); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.addRImm(EAX, 27); a.movMemR('v_cy', EAX);
  a.movMemImm('v_cr', 6); a.movMemImm('v_rc', 0xffffff); a.movMemImm('v_ra', 255);
  a.call32('fill_circle_aa');
  a.movMemImm('v_cr', 4); a.movMemImm('v_rc', 0xf43f5e);
  a.call32('fill_circle_aa');
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 42); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.addRImm(EAX, 19); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff);
  a.movLabel(ESI, 'str_poweroff'); a.call32('draw_text');

  // TOP RIGHT: Circular Close 'X' button (30x30, r=15)
  a.movRMem(EAX, 'v_menu_x'); a.movRMem(EBX, 'v_menu_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 44);
  a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.addRImm(EAX, 12); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 30); a.movMemImm('v_rh', 30); a.movMemImm('v_rr', 15);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 220);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 11); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 7); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'str_x'); a.call32('draw_text');

  // Section header "APP LIBRARY"
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 18); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.addRImm(EAX, 60); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'str_applib'); a.call32('draw_text');

  // Draw 6 interactive circular-badge App Library rows (stride 44px)
  a.movMemImm('v_tmp_i', 0);
  a.label('dsm_row');
  a.movRMem(EAX, 'v_tmp_i');
  a.imulRImm(EAX, 44);
  a.movRMem(EBX, 'v_menu_y'); a.addRImm(EBX, 80); a.addRR(EAX, EBX);
  a.movMemR('v_tmp_y', EAX);
  // Stop if row would collide with menu footer
  a.movRMem(EBX, 'v_menu_y'); a.movRMem(ECX, 'v_menu_h'); a.addRR(EBX, ECX); a.subRImm(EBX, 38);
  a.cmpRR(EAX, EBX); a.jg32('dsm_done_rows');

  // Colored smooth circular icon badge (34x34, r=12)
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 18); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 34); a.movMemImm('v_rh', 34); a.movMemImm('v_rr', 12);
  a.movLabel(ESI, 'tbl_app_colors');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(EAX, ESI); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 245);
  a.call32('fill_round_rect');

  // Crisp vector icon inside badge (icon index = v_tmp_i + 1)
  a.movRMem(EAX, 'v_tmp_i'); a.incR(EAX); a.movMemR('v_ic_idx', EAX);
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 35); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 17); a.movMemR('v_cy', EAX);
  a.movMemImm('v_ic_col', 0xffffff);
  a.call32('draw_vector_icon');

  // App label text
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 64); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 9); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_app_ptrs');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI);
  a.call32('draw_text');

  a.movRMem(EAX, 'v_tmp_i'); a.incR(EAX); a.movMemR('v_tmp_i', EAX);
  a.cmpRImm(EAX, 6);
  a.jb32('dsm_row');

  a.label('dsm_done_rows');
  // Bottom quiet hint inside tall menu
  a.movRMem(EAX, 'v_menu_x'); a.addRImm(EAX, 18); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_menu_y'); a.movRMem(EBX, 'v_menu_h'); a.addRR(EAX, EBX); a.subRImm(EAX, 24);
  a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'str_menu_ftr'); a.call32('draw_text');
  a.movMemImm('v_tmax_x', 9999);
  a.ret();

  // ---- Slim Floating Pill Taskbar (h=54, r=24, 7 circular vector icon buttons) ----
  a.label('draw_taskbar');
  // Soft drop shadow
  a.movRMem(EAX, 'v_dock_x'); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_dock_y'); a.addRImm(EAX, 8); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 342); a.movMemImm('v_rh', 54); a.movMemImm('v_rr', 24);
  a.movMemImm('v_rc', 0x000000); a.movMemImm('v_ra', 60);
  a.call32('fill_round_rect');

  // Hairline glass border
  a.movRMem(EAX, 'v_dock_x'); a.decR(EAX); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_dock_y'); a.decR(EAX); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 344); a.movMemImm('v_rh', 56); a.movMemImm('v_rr', 25);
  a.movRMem(EAX, 'v_bdr'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');

  // Main frosted pill bar
  a.movRMem(EAX, 'v_dock_x'); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_dock_y'); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 342); a.movMemImm('v_rh', 54); a.movMemImm('v_rr', 24);
  a.movRMem(EAX, 'v_glass'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 222);
  a.call32('fill_round_rect');

  // 7 crisp circular/squircle buttons (38x38, r=15, stride 46px)
  a.movMemImm('v_tmp_i', 0);
  a.label('dt_loop');
  a.movRMem(EAX, 'v_tmp_i'); a.imulRImm(EAX, 46);
  a.movRMem(EBX, 'v_dock_x'); a.addRImm(EBX, 14); a.addRR(EAX, EBX);
  a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_dock_y'); a.addRImm(EAX, 8); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 38); a.movMemImm('v_rh', 38); a.movMemImm('v_rr', 15);

  // Determine active state
  a.movMemImm('v_tmp_act', 0);
  a.movRMem(EAX, 'v_tmp_i');
  a.cmpRImm(EAX, 0);
  a.jne32('dt_chk_app');
  a.cmpByteMemImm('v_dash_open', 1);
  a.jne32('dt_draw_btn');
  a.movMemImm('v_tmp_act', 1);
  a.jmp32('dt_draw_btn');

  a.label('dt_chk_app');
  a.cmpByteMemImm('v_dash_open', 1);
  a.je32('dt_draw_btn');
  a.cmpByteMemImm('v_win_open', 1);
  a.jne32('dt_draw_btn');
  a.movzxRByteMem(EBX, 'v_sel');
  a.cmpRR(EAX, EBX);
  a.jne32('dt_draw_btn');
  a.movMemImm('v_tmp_act', 1);

  a.label('dt_draw_btn');
  a.cmpMemImm('v_tmp_act', 1);
  a.jne32('dt_idle_btn');
  a.movMemImm('v_rc', accentRgb); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movMemImm('v_ic_col', 0xffffff);
  a.jmp32('dt_icon');
  a.label('dt_idle_btn');
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 170);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_ic_col', EAX);

  a.label('dt_icon');
  a.movRMem(EAX, 'v_tmp_i'); a.movMemR('v_ic_idx', EAX);
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 19); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 19); a.movMemR('v_cy', EAX);
  a.call32('draw_vector_icon');

  // Tiny smooth circular active indicator dot under active button
  a.cmpMemImm('v_tmp_act', 1);
  a.jne32('dt_next');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 19); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_dock_y'); a.addRImm(EAX, 50); a.movMemR('v_cy', EAX);
  a.movMemImm('v_cr', 2); a.movMemImm('v_rc', accentRgb); a.movMemImm('v_ra', 255);
  a.call32('fill_circle_aa');

  a.label('dt_next');
  a.movRMem(EAX, 'v_tmp_i'); a.incR(EAX); a.movMemR('v_tmp_i', EAX);
  a.cmpRImm(EAX, 7);
  a.jb32('dt_loop');
  a.ret();

  // ---- Rounded Floating Desktop Window with Circular macOS Traffic-Light Dots ----
  a.label('draw_window');
  // Shadow
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 6); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 12); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.movMemR('v_rw', EAX);
  a.movRMem(EAX, 'v_win_h'); a.movMemR('v_rh', EAX);
  a.movMemImm('v_rr', 20); a.movMemImm('v_rc', 0x000000); a.movMemImm('v_ra', 60);
  a.call32('fill_round_rect');

  // Border
  a.movRMem(EAX, 'v_win_x'); a.decR(EAX); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.decR(EAX); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.addRImm(EAX, 2); a.movMemR('v_rw', EAX);
  a.movRMem(EAX, 'v_win_h'); a.addRImm(EAX, 2); a.movMemR('v_rh', EAX);
  a.movMemImm('v_rr', 21); a.movRMem(EAX, 'v_bdr'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 190);
  a.call32('fill_round_rect');

  // Body
  a.movRMem(EAX, 'v_win_x'); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.movMemR('v_rw', EAX);
  a.movRMem(EAX, 'v_win_h'); a.movMemR('v_rh', EAX);
  a.movMemImm('v_rr', 20); a.movRMem(EAX, 'v_card'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 240);
  a.call32('fill_round_rect');

  // Header strip divider line
  a.movRMem(EAX, 'v_win_x'); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 44); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 1); a.movMemImm('v_rr', 0);
  a.movRMem(EAX, 'v_bdr'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 180);
  a.call32('fill_round_rect');

  // 3 TRUE smooth circular macOS dots (r=6, anti-aliased!)
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 22); a.movMemR('v_cy', EAX);
  a.movMemImm('v_cr', 6); a.movMemImm('v_ra', 255);
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_cx', EAX);
  a.movMemImm('v_rc', 0xff5f57); a.call32('fill_circle_aa');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 44); a.movMemR('v_cx', EAX);
  a.movMemImm('v_rc', 0xfebc2e); a.call32('fill_circle_aa');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 64); a.movMemR('v_cx', EAX);
  a.movMemImm('v_rc', 0x28c840); a.call32('fill_circle_aa');

  // Window Title + Content based on v_sel (1..7)
  a.movzxRByteMem(EAX, 'v_sel');
  a.decR(EAX); // 0..6
  a.cmpRImm(EAX, 6); a.jbe32('dw_idx_ok'); a.xorRR(EAX, EAX);
  a.label('dw_idx_ok');
  a.movMemR('v_tmp_i', EAX);

  // Strict horizontal text clipping inside window border
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 18);
  a.movMemR('v_tmax_x', EAX);

  // Title string
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 86); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 14); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_app_ptrs');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  // Specialized Interactive Views: 0 = Play Store, 1 = Real Snake Game, 4 = Settings, 5 = Wi-Fi, 6 = Mist Browser
  a.movRMem(EAX, 'v_tmp_i');
  a.cmpRImm(EAX, 0); a.jne32('dw_chk_game');
  a.call32('draw_store_view');
  a.jmp32('dw_footer');
  a.label('dw_chk_game');
  a.cmpRImm(EAX, 1); a.jne32('dw_chk_set');
  a.call32('draw_snake_view');
  a.jmp32('dw_footer');
  a.label('dw_chk_set');
  a.cmpRImm(EAX, 4); a.jne32('dw_chk_wifi');
  a.call32('draw_settings_view');
  a.jmp32('dw_footer');

  a.label('dw_chk_wifi');
  a.cmpRImm(EAX, 5); a.jne32('dw_chk_br');
  a.call32('draw_wifi_web_view');
  a.jmp32('dw_footer');

  a.label('dw_chk_br');
  a.cmpRImm(EAX, 6); a.jne32('dw_generic');
  a.call32('draw_browser_view');
  a.jmp32('dw_footer');

  a.label('dw_generic');
  // Hero badge + heading inside window
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 28); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 68); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 52); a.movMemImm('v_rh', 52); a.movMemImm('v_rr', 16);
  a.movLabel(ESI, 'tbl_app_colors');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(EAX, ESI); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_tmp_i'); a.incR(EAX); a.movMemR('v_ic_idx', EAX);
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 54); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 94); a.movMemR('v_cy', EAX);
  a.movMemImm('v_ic_col', 0xffffff); a.call32('draw_vector_icon');

  a.label('dw_gen_norm');
  // Content line 1 (heading next to badge)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 96); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 76); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_win_l1');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  // Content line 2 (muted)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 96); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 100); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_win_l2');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  // Content card (rounded inner surface)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 144); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 48); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 120); a.movMemImm('v_rr', 16);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');

  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 40); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 168); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_win_c1');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 40); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 198); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_win_c2');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 40); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 228); a.movMemR('v_ty', EAX);
  a.movLabel(ESI, 'tbl_win_c3');
  a.movRMem(EAX, 'v_tmp_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  a.label('dw_footer');
  // Bottom shortcut hint inside window
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.movRMem(EBX, 'v_win_h'); a.addRR(EAX, EBX); a.subRImm(EAX, 34);
  a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', accentRgb);
  a.movLabel(ESI, 'str_win_hint'); a.call32('draw_text');
  a.movMemImm('v_tmax_x', 9999);
  a.ret();

  // ---- Interactive Play Store View (Mist Browser + Chrome + Snake + Notes + Games) ----
  a.label('draw_store_view');
  a.movMemImm('v_st_i', 0);
  a.label('dsv_lp');
  a.movRMem(EAX, 'v_st_i');
  a.imulRImm(EAX, 44);
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 54); a.addRR(EAX, EBX);
  a.movMemR('v_tmp_y', EAX);

  // Row rounded card (h=38, r=10)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 38); a.movMemImm('v_rr', 10);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');

  // Row color icon badge (26x26, r=7)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 30); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 6); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 26); a.movMemImm('v_rh', 26); a.movMemImm('v_rr', 7);
  a.movLabel(ESI, 'tbl_st_col');
  a.movRMem(EAX, 'v_st_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(EAX, ESI); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');

  // Clip Title & Subtitle safely before right action button
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 108);
  a.movMemR('v_tmax_x', EAX);

  // Row Title
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 66); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 3); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_st_name');
  a.movRMem(EAX, 'v_st_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  // Row Subtitle
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 66); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 20); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_st_sub');
  a.movRMem(EAX, 'v_st_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 18);
  a.movMemR('v_tmax_x', EAX);

  // Right Pill Action Button (w=66, h=24, x=win_x+win_w-100)
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 100);
  a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 7); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 66); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 12);

  a.movRMem(EAX, 'v_st_i');
  a.cmpRImm(EAX, 0); a.je32('dsv_b0'); // Mist Browser
  a.cmpRImm(EAX, 2); a.je32('dsv_b2'); // Snake Game
  a.cmpRImm(EAX, 3); a.je32('dsv_b3'); // Foggy Notes
  // Rows 1 & 4 (Google Chrome & Minecraft/Roblox -> EXT Linux ISO pill)
  a.movMemImm('v_rc', 0x475569); a.movMemImm('v_ra', 210);
  a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_ext');
  a.jmp32('dsv_btxt');

  // Row 0: Mist Browser (locked on 1.0, GET/OPEN on 1.1+)
  a.label('dsv_b0');
  a.cmpByteMemImm('v_os_ver', 11); a.jae32('dsv_b0_unlk');
  a.movMemImm('v_rc', 0x64748b); a.movMemImm('v_ra', 220); a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_lck'); a.jmp32('dsv_btxt');
  a.label('dsv_b0_unlk');
  a.movzxRByteMem(EAX, 'v_installed'); a.testAlImm(4); a.jne32('dsv_b0_open');
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_get'); a.jmp32('dsv_btxt');
  a.label('dsv_b0_open');
  a.movMemImm('v_rc', 0x059669); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_open'); a.jmp32('dsv_btxt');

  // Row 2: Snake Game (bit 0)
  a.label('dsv_b2');
  a.movzxRByteMem(EAX, 'v_installed'); a.testAlImm(1); a.jne32('dsv_b2_open');
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_get'); a.jmp32('dsv_btxt');
  a.label('dsv_b2_open');
  a.movMemImm('v_rc', 0x059669); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_open'); a.jmp32('dsv_btxt');

  // Row 3: Foggy Notes (bit 1)
  a.label('dsv_b3');
  a.movzxRByteMem(EAX, 'v_installed'); a.testAlImm(2); a.jne32('dsv_b3_ok');
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_get'); a.jmp32('dsv_btxt');
  a.label('dsv_b3_ok');
  a.movMemImm('v_rc', 0x059669); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movLabel(ESI, 's_btn_ok');

  a.label('dsv_btxt');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 17); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 4); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff);
  a.call32('draw_text');

  a.movRMem(EAX, 'v_st_i'); a.incR(EAX); a.movMemR('v_st_i', EAX);
  a.cmpRImm(EAX, 5); a.jb32('dsv_lp');

  // Honest footer note under rows
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 26); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 278); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_st_note'); a.call32('draw_text');
  a.ret();

  // ---- Interactive Settings View (Theme, Wallpaper, Window Size, Power, OS Update 1.0->1.3.0) ----
  a.label('draw_settings_view');
  // Row 0 (y+54..94): Theme (Light / Dark)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 54); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 40); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 66); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_set_theme'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 118);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 60); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 84); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 22); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff);
  a.cmpByteMemImm('v_theme', 0); a.jne32('dsvt_dk');
  a.movLabel(ESI, 'str_light'); a.jmp32('dsvt_go');
  a.label('dsvt_dk'); a.movLabel(ESI, 'str_dark');
  a.label('dsvt_go'); a.call32('draw_text');

  // Row 1 (y+100..140): Wallpaper (Lake / Aurora / Sunset)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 100); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 40); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 112); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_set_wall'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 118);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 106); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 84); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0x0d9488); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 18); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff);
  a.cmpByteMemImm('v_wall', 1); a.je32('dsvw_1');
  a.cmpByteMemImm('v_wall', 2); a.je32('dsvw_2');
  a.movLabel(ESI, 's_w_lake'); a.jmp32('dsvw_go');
  a.label('dsvw_1'); a.movLabel(ESI, 's_w_aur'); a.jmp32('dsvw_go');
  a.label('dsvw_2'); a.movLabel(ESI, 's_w_sun');
  a.label('dsvw_go'); a.call32('draw_text');

  // Row 2 (y+146..186): Window Size (Normal / Full)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 146); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 40); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 158); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_set_win'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 118);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 152); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 84); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0x4f46e5); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 18); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff);
  a.cmpByteMemImm('v_max', 1); a.je32('dsvm_1');
  a.movLabel(ESI, 's_sz_nrm'); a.jmp32('dsvm_go');
  a.label('dsvm_1'); a.movLabel(ESI, 's_sz_ful');
  a.label('dsvm_go'); a.call32('draw_text');

  // Row 3 (y+192..232): Power & Restart buttons
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 192); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 40); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 204); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_set_pwr'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 198);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 198); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 74); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0xd97706); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 14); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_btn_rst'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 114);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 198); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 80); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0xe11d48); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 28); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_btn_off'); a.call32('draw_text');

  // Row 4 (y+238..278): OS System Update (TEST 1.0 | UPDATE 1.2)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 238); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 40); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 250); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_set_upd'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 198);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 244); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 74); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0xb45309); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 6); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_btn_t10'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 114);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 244); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 80); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 16); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_btn_upd'); a.call32('draw_text');

  // Hint under rows
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 26); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 284); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_set_note'); a.call32('draw_text');
  a.ret();

  // ---- Interactive Wi-Fi & Web View (1.1+ unlocked, 1.0 locked) ----
  a.label('draw_wifi_web_view');
  a.cmpByteMemImm('v_os_ver', 11); a.jae32('dww_unlocked');
  // 1.0 locked badge + card
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 28); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 68); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 52); a.movMemImm('v_rh', 52); a.movMemImm('v_rr', 16);
  a.movMemImm('v_rc', 0x64748b); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movMemImm('v_ic_idx', 6);
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 54); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 94); a.movMemR('v_cy', EAX);
  a.movMemImm('v_ic_col', 0xffffff); a.call32('draw_vector_icon');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 96); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 76); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_l1_6_lk'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 96); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 100); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_l2_6_lk'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 144); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 48); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 120); a.movMemImm('v_rr', 16);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 40); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 168); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_c1_6_lk'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 40); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 198); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_c2_6_lk'); a.call32('draw_text');
  a.ret();

  a.label('dww_unlocked');
  // Row 0 (y+54..94): Wi-Fi Radio toggle
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 54); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 40); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 66); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_wf_rad'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 118);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 60); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 84); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.cmpByteMemImm('v_wifi_on', 1); a.jne32('dww_rad_off');
  a.movMemImm('v_rc', 0x059669); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 34); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_wf_on'); a.call32('draw_text');
  a.jmp32('dww_nets');
  a.label('dww_rad_off');
  a.movMemImm('v_rc', 0x475569); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 30); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_btn_off'); a.call32('draw_text');

  // 3 Clickable Network Rows (y+100, y+140, y+180; h=36)
  a.label('dww_nets');
  a.movMemImm('v_st_i', 0);
  a.label('dww_nlp');
  a.movRMem(EAX, 'v_st_i'); a.imulRImm(EAX, 40);
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 100); a.addRR(EAX, EBX);
  a.movMemR('v_tmp_y', EAX);
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 36); a.movMemImm('v_rr', 10);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  // Network name (clipped cleanly before button)
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 128);
  a.movMemR('v_tmax_x', EAX);
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 10); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_wf_ssid');
  a.movRMem(EAX, 'v_st_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 18);
  a.movMemR('v_tmax_x', EAX);
  // Right status pill (ACTIVE if connected + radio on, else SELECT)
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 118);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_tmp_y'); a.addRImm(EAX, 6); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 84); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 12);
  a.cmpByteMemImm('v_wifi_on', 1); a.jne32('dww_nsel');
  a.movzxRByteMem(EAX, 'v_wifi_net');
  a.movRMem(EBX, 'v_st_i'); a.cmpRR(EAX, EBX); a.jne32('dww_nsel');
  a.movMemImm('v_rc', 0x059669); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 18); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 4); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_wf_act'); a.call32('draw_text');
  a.jmp32('dww_nnext');
  a.label('dww_nsel');
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 220); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 18); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 4); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_wf_sel'); a.call32('draw_text');
  a.label('dww_nnext');
  a.movRMem(EAX, 'v_st_i'); a.incR(EAX); a.movMemR('v_st_i', EAX);
  a.cmpRImm(EAX, 3); a.jb32('dww_nlp');

  // Mist Browser + Full Linux OS Card (y+224..294)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 224); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 70); a.movMemImm('v_rr', 12);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 34); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 232); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_l1_6'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 34); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 252); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_l2_6'); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 34); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 270); a.movMemR('v_ty', EAX);
  a.movLabel(ESI, 's_c1_6'); a.call32('draw_text');
  a.ret();

  // ---- Interactive Mist Browser View (v_sel == 7, installed from Play Store) ----
  a.label('draw_browser_view');
  // Address bar pill (y+54, h=34, r=17)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 54); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 34); a.movMemImm('v_rr', 17);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 195);
  a.call32('fill_round_rect');
  // URL text clipped before STORE button
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 104);
  a.movMemR('v_tmax_x', EAX);
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 63); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_br_url');
  a.movzxRByteMem(EAX, 'v_br_tab'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 18);
  a.movMemR('v_tmax_x', EAX);
  // STORE back button inside address bar
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 96);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 59); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 66); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 12);
  a.movMemImm('v_rc', 0x475569); a.movMemImm('v_ra', 245); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 13); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 4); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_br_store'); a.call32('draw_text');

  // Wi-Fi status bar (y+94, h=36, r=10)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 94); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 36); a.movMemImm('v_rr', 10);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 104); a.movMemR('v_ty', EAX);
  a.cmpByteMemImm('v_wifi_on', 1); a.jne32('dbv_wf_off');
  a.movMemImm('v_tc', 0x34d399);
  a.movLabel(ESI, 's_br_wf_on'); a.call32('draw_text');
  a.jmp32('dbv_wf_btn');
  a.label('dbv_wf_off');
  a.movMemImm('v_tc', 0xfb7185);
  a.movLabel(ESI, 's_br_wf_off'); a.call32('draw_text');
  a.label('dbv_wf_btn');
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 114);
  a.movMemR('v_rx', EAX); a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 100); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 80); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 12);
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 19); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 4); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 'str_tb_wflk'); a.call32('draw_text');

  // 3 Clickable Tab Pills (y+138, h=28, w=110, stride=120)
  a.movMemImm('v_st_i', 0);
  a.label('dbv_tab_lp');
  a.movRMem(EAX, 'v_st_i'); a.imulRImm(EAX, 120);
  a.movRMem(EBX, 'v_win_x'); a.addRImm(EBX, 22); a.addRR(EAX, EBX);
  a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 138); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 110); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 10);
  a.movzxRByteMem(EAX, 'v_br_tab'); a.movRMem(EBX, 'v_st_i'); a.cmpRR(EAX, EBX);
  a.jne32('dbv_tab_idle');
  a.movMemImm('v_rc', 0x0284c7); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movMemImm('v_tc', 0xffffff);
  a.jmp32('dbv_tab_txt');
  a.label('dbv_tab_idle');
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 175); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.label('dbv_tab_txt');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 18); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movLabel(ESI, 'tbl_br_tab');
  a.movRMem(EAX, 'v_st_i'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');
  a.movRMem(EAX, 'v_st_i'); a.incR(EAX); a.movMemR('v_st_i', EAX);
  a.cmpRImm(EAX, 3); a.jb32('dbv_tab_lp');

  // Main Page Viewport Card (y+174, h=116, r=14)
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 22); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 174); a.movMemR('v_ry', EAX);
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 44); a.movMemR('v_rw', EAX);
  a.movMemImm('v_rh', 116); a.movMemImm('v_rr', 14);
  a.movRMem(EAX, 'v_idle'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 165);
  a.call32('fill_round_rect');

  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 190); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_br_l1');
  a.movzxRByteMem(EAX, 'v_br_tab'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 218); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 'tbl_br_l2');
  a.movzxRByteMem(EAX, 'v_br_tab'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');

  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 36); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 246); a.movMemR('v_ty', EAX);
  a.movLabel(ESI, 'tbl_br_l3');
  a.movzxRByteMem(EAX, 'v_br_tab'); a.shlR(EAX, 2); a.addRR(ESI, EAX);
  a.movRPtr(ESI, ESI); a.call32('draw_text');
  a.ret();

  // ---- Centered Native x86 OS Update Popup Modal (1.0/1.1/1.2/1.3.0 -> 1.3.1) ----
  a.label('draw_update_modal');
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 496); a.shrR(EAX, 1); a.movMemR('v_up_x', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.subRImm(EAX, 204); a.shrR(EAX, 1); a.movMemR('v_up_y', EAX);
  // Drop shadow
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 6); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 12); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 496); a.movMemImm('v_rh', 204); a.movMemImm('v_rr', 18);
  a.movMemImm('v_rc', 0x000000); a.movMemImm('v_ra', 110); a.call32('fill_round_rect');
  // Blue border
  a.movRMem(EAX, 'v_up_x'); a.decR(EAX); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.decR(EAX); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 498); a.movMemImm('v_rh', 206); a.movMemImm('v_rr', 19);
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 235); a.call32('fill_round_rect');
  // Card body
  a.movRMem(EAX, 'v_up_x'); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 496); a.movMemImm('v_rh', 204); a.movMemImm('v_rr', 18);
  a.movRMem(EAX, 'v_card'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 250); a.call32('fill_round_rect');
  // Divider
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 44); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rh', 1); a.movMemImm('v_rr', 0);
  a.movRMem(EAX, 'v_bdr'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 190); a.call32('fill_round_rect');
  // Clip text safely inside modal
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 480); a.movMemR('v_tmax_x', EAX);
  // Title & copy
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 20); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 14); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_up_title'); a.call32('draw_text');
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 20); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 58); a.movMemR('v_ty', EAX);
  a.movLabel(ESI, 's_up_l1'); a.call32('draw_text');
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 20); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 82); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_up_l2'); a.call32('draw_text');
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 20); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 108); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0x059669);
  a.movLabel(ESI, 's_up_l3'); a.call32('draw_text');
  // Button 1: I Do not agree to update
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 20); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 148); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 212); a.movMemImm('v_rh', 34); a.movMemImm('v_rr', 10);
  a.movMemImm('v_rc', 0x475569); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 10); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 9); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_up_no'); a.call32('draw_text');
  // Button 2: Yes, I would like to update
  a.movRMem(EAX, 'v_up_x'); a.addRImm(EAX, 244); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_up_y'); a.addRImm(EAX, 148); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 232); a.movMemImm('v_rh', 34); a.movMemImm('v_rr', 10);
  a.movMemImm('v_rc', 0x2563eb); a.movMemImm('v_ra', 255); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 8); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 9); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff); a.movLabel(ESI, 's_up_yes'); a.call32('draw_text');
  a.movMemImm('v_tmax_x', 9999);
  a.ret();

  // ---- Non-Destructive Warm System Restart into FOGI OS 1.3.1 (keeps all settings/data) ----
  a.label('do_accept_update_restart');
  a.movByteMemImm('v_upd_open', 0);
  a.movByteMemImm('v_os_ver', 14);
  a.movByteMemImm('v_boot_upd', 1);
  a.call32('draw_boot_splash');
  a.movByteMemImm('v_boot_upd', 0);
  a.call32('build_wallpaper');
  a.call32('calc_win_rect');
  a.ret();

  // ---- Real Playable SNAKE Game View (20x10 Grid, cell=14px -> 280x140) ----
  a.label('draw_snake_view');
  // Score label & START/RETRY button
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 60); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_sn_score'); a.call32('draw_text');
  a.movRMem(EAX, 'v_sn_score'); a.call32('draw_2digits');

  // Status label next to score
  a.movRMem(EAX, 'v_tx'); a.addRImm(EAX, 16); a.movMemR('v_tx', EAX);
  a.cmpByteMemImm('v_sn_state', 2); a.jne32('dsv_chk_go');
  a.movMemImm('v_tc', 0xf43f5e); a.movLabel(ESI, 's_sn_over'); a.call32('draw_text');
  a.jmp32('dsv_btn');
  a.label('dsv_chk_go');
  a.cmpByteMemImm('v_sn_state', 1); a.je32('dsv_btn');
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_sn_rdy'); a.call32('draw_text');

  a.label('dsv_btn');
  // Start / Retry Pill Button (top-right of game header)
  a.movRMem(EAX, 'v_win_x'); a.movRMem(EBX, 'v_win_w'); a.addRR(EAX, EBX); a.subRImm(EAX, 114);
  a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 54); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 90); a.movMemImm('v_rh', 28); a.movMemImm('v_rr', 14);
  a.movMemImm('v_rc', 0x059669); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rx'); a.addRImm(EAX, 22); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_ry'); a.addRImm(EAX, 6); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xffffff);
  a.cmpByteMemImm('v_sn_state', 1); a.jne32('dsv_bgo');
  a.movLabel(ESI, 's_sn_rst'); a.jmp32('dsv_bgo2');
  a.label('dsv_bgo');
  a.movLabel(ESI, 's_sn_play');
  a.label('dsv_bgo2');
  a.call32('draw_text');

  // Compute centered board origin (v_gx, v_gy) for 280x140 board
  a.movRMem(EAX, 'v_win_w'); a.subRImm(EAX, 280); a.shrR(EAX, 1);
  a.movRMem(EBX, 'v_win_x'); a.addRR(EAX, EBX); a.movMemR('v_gx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 92); a.movMemR('v_gy', EAX);

  a.call32('draw_snake_board');

  // Controls hint below board
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_gy'); a.addRImm(EAX, 152); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_muted'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_sn_ctrl'); a.call32('draw_text');
  a.ret();

  a.label('draw_snake_board');
  // Board border + obsidian background (280x140)
  a.movRMem(EAX, 'v_gx'); a.subRImm(EAX, 2); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_gy'); a.subRImm(EAX, 2); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 284); a.movMemImm('v_rh', 144); a.movMemImm('v_rr', 10);
  a.movMemImm('v_rc', 0x334155); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');

  a.movRMem(EAX, 'v_gx'); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_gy'); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 280); a.movMemImm('v_rh', 140); a.movMemImm('v_rr', 8);
  a.movMemImm('v_rc', 0x0b101c); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');

  // Red circular apple (v_fx, v_fy)
  a.movRMem(EAX, 'v_fx'); a.imulRImm(EAX, 14); a.addRImm(EAX, 7);
  a.movRMem(EBX, 'v_gx'); a.addRR(EAX, EBX); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_fy'); a.imulRImm(EAX, 14); a.addRImm(EAX, 7);
  a.movRMem(EBX, 'v_gy'); a.addRR(EAX, EBX); a.movMemR('v_cy', EAX);
  a.movMemImm('v_cr', 5); a.movMemImm('v_rc', 0xf43f5e); a.movMemImm('v_ra', 255);
  a.call32('fill_circle_aa');

  // Draw snake segments (0..v_sn_len-1)
  a.movMemImm('v_st_i', 0);
  a.label('dsb_seg');
  a.movRMem(EAX, 'v_st_i');
  a.movRMem(EBX, 'v_sn_len');
  a.cmpRR(EAX, EBX); a.jae32('dsb_done');
  a.push(EAX);
  a.movLabel(ESI, 'tbl_sn_x'); a.addRR(ESI, EAX); a.movzxRBytePtr(EBX, ESI);
  a.imulRImm(EBX, 14); a.incR(EBX); a.movRMem(ECX, 'v_gx'); a.addRR(EBX, ECX); a.movMemR('v_rx', EBX);
  a.pop(EAX); a.push(EAX);
  a.movLabel(ESI, 'tbl_sn_y'); a.addRR(ESI, EAX); a.movzxRBytePtr(EBX, ESI);
  a.imulRImm(EBX, 14); a.incR(EBX); a.movRMem(ECX, 'v_gy'); a.addRR(EBX, ECX); a.movMemR('v_ry', EBX);
  a.movMemImm('v_rw', 12); a.movMemImm('v_rh', 12); a.movMemImm('v_rr', 4);
  a.pop(EAX);
  a.testRR(EAX, EAX); a.jne32('dsb_body');
  a.movMemImm('v_rc', 0x34d399); a.jmp32('dsb_draw');
  a.label('dsb_body');
  a.movMemImm('v_rc', 0x10b981);
  a.label('dsb_draw');
  a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_st_i'); a.incR(EAX); a.movMemR('v_st_i', EAX);
  a.jmp32('dsb_seg');
  a.label('dsb_done');
  a.ret();

  // Fast partial blit ONLY on Snake board + score strip (silky smooth in QEMU/Zelicra!)
  a.label('draw_snake_board_live');
  a.call32('draw_snake_board');
  // Also update score digits in header strip
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 56); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 210); a.movMemImm('v_rh', 24); a.movMemImm('v_rr', 0);
  a.movRMem(EAX, 'v_card'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 255);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_win_x'); a.addRImm(EAX, 24); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_win_y'); a.addRImm(EAX, 60); a.movMemR('v_ty', EAX);
  a.movRMem(EAX, 'v_ink'); a.movMemR('v_tc', EAX);
  a.movLabel(ESI, 's_sn_score'); a.call32('draw_text');
  a.movRMem(EAX, 'v_sn_score'); a.call32('draw_2digits');
  a.cmpByteMemImm('v_sn_state', 2); a.jne32('dsbl_bl');
  a.movRMem(EAX, 'v_tx'); a.addRImm(EAX, 16); a.movMemR('v_tx', EAX);
  a.movMemImm('v_tc', 0xf43f5e); a.movLabel(ESI, 's_sn_over'); a.call32('draw_text');
  a.label('dsbl_bl');
  // Blit score strip
  a.call32('blit_rect');
  // Blit 284x144 board only
  a.movRMem(EAX, 'v_gx'); a.subRImm(EAX, 2); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_gy'); a.subRImm(EAX, 2); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 284); a.movMemImm('v_rh', 144);
  a.call32('blit_rect');
  a.call32('draw_cursor_vram');
  a.ret();

  a.label('snake_reset');
  a.movMemImm('v_sn_len', 3);
  a.movMemImm('v_sn_score', 0);
  a.movMemImm('v_sn_dx', 1); a.movMemImm('v_sn_dy', 0);
  a.movMemImm('v_sn_cnt', 0);
  a.movByteMemImm('v_sn_state', 1);
  // Seed initial 3 segments at (10,5),(9,5),(8,5)
  a.movLabel(ESI, 'tbl_sn_x');
  a.movImm(EAX, 10); a.movBytePtrAl(ESI); a.incR(ESI);
  a.movImm(EAX, 9);  a.movBytePtrAl(ESI); a.incR(ESI);
  a.movImm(EAX, 8);  a.movBytePtrAl(ESI);
  a.movLabel(ESI, 'tbl_sn_y');
  a.movImm(EAX, 5); a.movBytePtrAl(ESI); a.incR(ESI);
  a.movBytePtrAl(ESI); a.incR(ESI);
  a.movBytePtrAl(ESI);
  a.call32('snake_spawn_food');
  a.ret();

  a.label('snake_spawn_food');
  a.movRMem(EAX, 'v_poll_cnt'); a.imulRImm(EAX, 1103515245); a.addRImm(EAX, 12345);
  a.movMemR('v_sn_rng', EAX);
  a.andRImm(EAX, 0x7fffffff);
  a.cdq(); a.movImm(EBX, 20); a.idivR(EBX); a.movMemR('v_fx', EDX);
  a.movRMem(EAX, 'v_sn_rng'); a.shrR(EAX, 8); a.andRImm(EAX, 0x7fffffff);
  a.cdq(); a.movImm(EBX, 10); a.idivR(EBX); a.movMemR('v_fy', EDX);
  a.ret();

  a.label('snake_tick');
  // Next head position
  a.movLabel(ESI, 'tbl_sn_x'); a.movzxRBytePtr(EAX, ESI);
  a.movRMem(EBX, 'v_sn_dx'); a.addRR(EAX, EBX);
  a.cmpRImm(EAX, 0); a.jl32('st_over');
  a.cmpRImm(EAX, 20); a.jge32('st_over');
  a.movMemR('v_nx', EAX);

  a.movLabel(ESI, 'tbl_sn_y'); a.movzxRBytePtr(EAX, ESI);
  a.movRMem(EBX, 'v_sn_dy'); a.addRR(EAX, EBX);
  a.cmpRImm(EAX, 0); a.jl32('st_over');
  a.cmpRImm(EAX, 10); a.jge32('st_over');
  a.movMemR('v_ny', EAX);

  // Check self-collision
  a.movMemImm('v_st_i', 0);
  a.label('st_sc');
  a.movRMem(ECX, 'v_st_i'); a.movRMem(EBX, 'v_sn_len'); a.cmpRR(ECX, EBX); a.jae32('st_mv');
  a.movLabel(ESI, 'tbl_sn_x'); a.addRR(ESI, ECX); a.movzxRBytePtr(EAX, ESI);
  a.movRMem(EBX, 'v_nx'); a.cmpRR(EAX, EBX); a.jne32('st_sc_n');
  a.movLabel(ESI, 'tbl_sn_y'); a.addRR(ESI, ECX); a.movzxRBytePtr(EAX, ESI);
  a.movRMem(EBX, 'v_ny'); a.cmpRR(EAX, EBX); a.je32('st_over');
  a.label('st_sc_n');
  a.incR(ECX); a.movMemR('v_st_i', ECX); a.jmp32('st_sc');

  a.label('st_mv');
  // Shift body back: for i = len down to 1
  a.movRMem(ECX, 'v_sn_len');
  a.cmpRImm(ECX, 60); a.jb32('st_sh_lp'); a.movImm(ECX, 59);
  a.label('st_sh_lp');
  a.testRR(ECX, ECX); a.je32('st_head');
  a.movLabel(ESI, 'tbl_sn_x'); a.addRR(ESI, ECX); a.decR(ESI); a.movzxRBytePtr(EAX, ESI);
  a.incR(ESI); a.movBytePtrAl(ESI);
  a.movLabel(ESI, 'tbl_sn_y'); a.addRR(ESI, ECX); a.decR(ESI); a.movzxRBytePtr(EAX, ESI);
  a.incR(ESI); a.movBytePtrAl(ESI);
  a.decR(ECX); a.jmp32('st_sh_lp');

  a.label('st_head');
  a.movRMem(EAX, 'v_nx'); a.movLabel(ESI, 'tbl_sn_x'); a.movBytePtrAl(ESI);
  a.movRMem(EAX, 'v_ny'); a.movLabel(ESI, 'tbl_sn_y'); a.movBytePtrAl(ESI);

  // Check ate apple
  a.movRMem(EAX, 'v_nx'); a.movRMem(EBX, 'v_fx'); a.cmpRR(EAX, EBX); a.jne32('st_ret');
  a.movRMem(EAX, 'v_ny'); a.movRMem(EBX, 'v_fy'); a.cmpRR(EAX, EBX); a.jne32('st_ret');
  a.movRMem(EAX, 'v_sn_len'); a.cmpRImm(EAX, 60); a.jae32('st_sc_inc');
  a.incR(EAX); a.movMemR('v_sn_len', EAX);
  a.label('st_sc_inc');
  a.movRMem(EAX, 'v_sn_score'); a.incR(EAX); a.cmpRImm(EAX, 99); a.jbe32('st_s_ok'); a.movImm(EAX, 99);
  a.label('st_s_ok'); a.movMemR('v_sn_score', EAX);
  a.call32('snake_spawn_food');
  a.ret();

  a.label('st_over');
  a.movByteMemImm('v_sn_state', 2);
  a.label('st_ret');
  a.ret();

  // =========================================================================
  // VECTOR ICONS (drawn mathematically using smooth anti-aliased SDF shapes!)
  // Input: v_ic_idx (0..6), v_cx, v_cy, v_ic_col
  // =========================================================================
  a.label('draw_vector_icon');
  a.movRMem(EAX, 'v_ic_col'); a.movMemR('v_rc', EAX); a.movMemImm('v_ra', 255);
  a.movRMem(EAX, 'v_ic_idx');
  a.cmpRImm(EAX, 0); a.je32('vi_home');
  a.cmpRImm(EAX, 1); a.je32('vi_store');
  a.cmpRImm(EAX, 2); a.je32('vi_game');
  a.cmpRImm(EAX, 3); a.je32('vi_files');
  a.cmpRImm(EAX, 4); a.je32('vi_iso');
  a.cmpRImm(EAX, 5); a.je32('vi_set');
  a.jmp32('vi_globe');

  // 0: Hamburger (3 smooth pill bars)
  a.label('vi_home');
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 8); a.movMemR('v_rx', EAX);
  a.movMemImm('v_rw', 16); a.movMemImm('v_rh', 2); a.movMemImm('v_rr', 1);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 6); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 1); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_cy'); a.addRImm(EAX, 4); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.ret();

  // 1: Play Store (smooth rounded bag + handle arc)
  a.label('vi_store');
  // Handle ring
  a.movMemImm('v_cr', 5); a.call32('fill_circle_aa');
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 4); a.movMemR('v_cy', EAX);
  a.movMemImm('v_cr', 5); a.call32('fill_circle_aa');
  a.movRMem(EAX, 'v_cy'); a.addRImm(EAX, 4); a.movMemR('v_cy', EAX);
  // Bag body
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 8); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 4); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 16); a.movMemImm('v_rh', 14); a.movMemImm('v_rr', 4);
  a.call32('fill_round_rect');
  // Cutout handle dot (approx subtle play dot)
  a.movRMem(EAX, 'v_cy'); a.addRImm(EAX, 3); a.movMemR('v_cy', EAX);
  a.movMemImm('v_cr', 3); a.movRMem(EAX, 'v_rc'); a.xorRImm(EAX, 0x333333); a.movMemR('v_rc', EAX);
  a.call32('fill_circle_aa');
  a.ret();

  // 2: Gamepad (rounded pill controller + D-pad + action dots!)
  a.label('vi_game');
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 9); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 5); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 18); a.movMemImm('v_rh', 11); a.movMemImm('v_rr', 5);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rc'); a.xorRImm(EAX, 0x333333); a.movMemR('v_rc', EAX);
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 5); a.movMemR('v_cx', EAX);
  a.movMemImm('v_cr', 2); a.call32('fill_circle_aa');
  a.movRMem(EAX, 'v_cx'); a.addRImm(EAX, 10); a.movMemR('v_cx', EAX);
  a.movMemImm('v_cr', 2); a.call32('fill_circle_aa');
  a.ret();

  // 3: Files (smooth rounded folder)
  a.label('vi_files');
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 9); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 7); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 8); a.movMemImm('v_rh', 6); a.movMemImm('v_rr', 2);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 4); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 18); a.movMemImm('v_rh', 12); a.movMemImm('v_rr', 3);
  a.call32('fill_round_rect');
  a.ret();

  // 3: Optical ISO Disc (true smooth anti-aliased disc + center ring!)
  a.label('vi_iso');
  a.movMemImm('v_cr', 9); a.call32('fill_circle_aa');
  a.movMemImm('v_cr', 3); a.movMemImm('v_ra', 180);
  a.movRMem(EAX, 'v_rc'); a.xorRImm(EAX, 0xffffff); a.movMemR('v_rc', EAX);
  a.call32('fill_circle_aa');
  a.ret();

  // 4: Settings Sliders (3 smooth tracks + circular knobs)
  a.label('vi_set');
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 8); a.movMemR('v_rx', EAX);
  a.movMemImm('v_rw', 16); a.movMemImm('v_rh', 2); a.movMemImm('v_rr', 1);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 6); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 1); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_cy'); a.addRImm(EAX, 4); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.movMemImm('v_cr', 3);
  a.movRMem(EAX, 'v_cx'); a.push(EAX);
  a.subRImm(EAX, 4); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 5); a.movMemR('v_cy', EAX); a.call32('fill_circle_aa');
  a.pop(EAX); a.push(EAX); a.addRImm(EAX, 4); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_cy'); a.addRImm(EAX, 5); a.movMemR('v_cy', EAX); a.call32('fill_circle_aa');
  a.pop(EAX); a.subRImm(EAX, 2); a.movMemR('v_cx', EAX);
  a.movRMem(EAX, 'v_cy'); a.addRImm(EAX, 5); a.movMemR('v_cy', EAX); a.call32('fill_circle_aa');
  a.ret();

  // 5: News Card (smooth rounded paper)
  a.label('vi_news');
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 8); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 7); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 16); a.movMemImm('v_rh', 14); a.movMemImm('v_rr', 3);
  a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_rc'); a.xorRImm(EAX, 0x333333); a.movMemR('v_rc', EAX);
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 5); a.movMemR('v_rx', EAX);
  a.movMemImm('v_rw', 10); a.movMemImm('v_rh', 2); a.movMemImm('v_rr', 1);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 4); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.movRMem(EAX, 'v_cy'); a.addRImm(EAX, 1); a.movMemR('v_ry', EAX); a.call32('fill_round_rect');
  a.ret();

  // 6: Google News Globe (smooth anti-aliased circle + equator pill)
  a.label('vi_globe');
  a.movMemImm('v_cr', 9); a.call32('fill_circle_aa');
  a.movRMem(EAX, 'v_rc'); a.xorRImm(EAX, 0x555555); a.movMemR('v_rc', EAX);
  a.movRMem(EAX, 'v_cx'); a.subRImm(EAX, 8); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_cy'); a.subRImm(EAX, 1); a.movMemR('v_ry', EAX);
  a.movMemImm('v_rw', 16); a.movMemImm('v_rh', 2); a.movMemImm('v_rr', 1);
  a.call32('fill_round_rect');
  a.ret();

  // =========================================================================
  // ANTI-ALIASED SDF PRIMITIVES (True circular corners — ZERO blocky pixels!)
  // =========================================================================
  // fill_round_rect(v_rx, v_ry, v_rw, v_rh, v_rr, v_rc, v_ra) -> draws into BACK_BUF
  a.label('fill_round_rect');
  // Clamp radius <= min(w, h)/2
  a.movRMem(EAX, 'v_rw'); a.movRMem(EBX, 'v_rh');
  a.cmpRR(EAX, EBX); a.jle32('frr_m'); a.movRR(EAX, EBX);
  a.label('frr_m'); a.shrR(EAX, 1);
  a.movRMem(EBX, 'v_rr');
  a.cmpRR(EBX, EAX); a.jle32('frr_rok'); a.movRR(EBX, EAX);
  a.label('frr_rok'); a.movMemR('v_rr', EBX);
  // Precompute inner r-1 and outer r+1 squared
  a.movRR(EAX, EBX); a.decR(EAX); a.cmpRImm(EAX, 0); a.jge32('frr_r1'); a.xorRR(EAX, EAX);
  a.label('frr_r1'); a.imulRR(EAX, EAX); a.movMemR('v_r_in2', EAX);
  a.movRR(EAX, EBX); a.incR(EAX); a.imulRR(EAX, EAX); a.movMemR('v_r_out2', EAX);

  a.xorRR(EDX, EDX); // ly = 0..h-1
  a.label('frr_y');
  a.movRMem(EBX, 'v_rh'); a.cmpRR(EDX, EBX); a.jae32('frr_done');
  a.movRMem(EAX, 'v_ry'); a.addRR(EAX, EDX);
  a.cmpRImm(EAX, 0); a.jl32('frr_ny');
  a.movRMem(EBX, 'v_fb_h'); a.cmpRR(EAX, EBX); a.jge32('frr_done');
  a.movMemR('v_abs_y', EAX);

  // Compute qy = max(0, r - ly, ly - (h - 1 - r))
  a.movRMem(EBX, 'v_rr');
  a.movRR(EAX, EBX); a.subRR(EAX, EDX);
  a.cmpRImm(EAX, 0); a.jg32('frr_qy_ok');
  a.movRMem(EAX, 'v_rh'); a.decR(EAX); a.subRR(EAX, EBX); // h - 1 - r
  a.movRR(ECX, EDX); a.subRR(ECX, EAX);
  a.movRR(EAX, ECX);
  a.cmpRImm(EAX, 0); a.jg32('frr_qy_ok');
  a.xorRR(EAX, EAX);
  a.label('frr_qy_ok');
  a.movMemR('v_qy', EAX);

  // Row base pointer in EDI = BACK_BUF + (abs_y * W + rx) * 4
  a.movRMem(EAX, 'v_abs_y');
  a.movRMem(EBX, 'v_fb_w');
  a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_rx');
  a.addRR(EAX, EBX);
  a.shlR(EAX, 2);
  a.addRImm(EAX, BACK_BUF);
  a.movRR(EDI, EAX);

  // FAST PATH: middle horizontal band (qy == 0) completely inside screen width!
  a.movRMem(EAX, 'v_qy');
  a.testRR(EAX, EAX);
  a.jne32('frr_row_slow');
  a.movRMem(EAX, 'v_rx');
  a.cmpRImm(EAX, 0); a.jl32('frr_row_slow');
  a.movRMem(EBX, 'v_rw'); a.addRR(EAX, EBX);
  a.movRMem(ECX, 'v_fb_w'); a.cmpRR(EAX, ECX); a.jg32('frr_row_slow');
  a.movRMem(ECX, 'v_rw');
  a.movRMem(EAX, 'v_ra');
  a.cmpRImm(EAX, 255);
  a.jb32('frr_fast_blend');
  // Ultra-fast opaque scanline fill (1 single rep stosd!)
  a.movRMem(EAX, 'v_rc');
  a.repStosd();
  a.jmp32('frr_ny');

  a.label('frr_fast_blend');
  // Fast inline translucent scanline blend (zero corner SDF, zero call overhead!)
  a.label('frr_fb_lp');
  a.push(ECX);
  a.movRPtr(EAX, EDI);
  a.movRMem(EBX, 'v_rc');
  a.movRMem(ECX, 'v_ra');
  a.call32('lerp_rgb');
  a.movPtrR(EDI, EAX);
  a.addRImm(EDI, 4);
  a.pop(ECX);
  a.decR(ECX);
  a.jne32('frr_fb_lp');
  a.jmp32('frr_ny');

  a.label('frr_row_slow');
  a.xorRR(ECX, ECX); // lx = 0..w-1
  a.label('frr_x');
  a.movRMem(EBX, 'v_rw'); a.cmpRR(ECX, EBX); a.jae32('frr_ny');
  a.movRMem(EAX, 'v_rx'); a.addRR(EAX, ECX);
  a.cmpRImm(EAX, 0); a.jl32('frr_nx');
  a.movRMem(EBX, 'v_fb_w'); a.cmpRR(EAX, EBX); a.jge32('frr_ny');

  // If qy == 0 -> strictly inside middle horizontal band!
  a.movRMem(EAX, 'v_qy');
  a.testRR(EAX, EAX);
  a.jne32('frr_chk_corner');
  a.movRMem(EAX, 'v_ra'); a.jmp32('frr_put');

  a.label('frr_chk_corner');
  // qx = max(0, r - lx, lx - (w - 1 - r))
  a.movRMem(EBX, 'v_rr');
  a.movRR(EAX, EBX); a.subRR(EAX, ECX);
  a.cmpRImm(EAX, 0); a.jg32('frr_qx_ok');
  a.movRMem(EAX, 'v_rw'); a.decR(EAX); a.subRR(EAX, EBX);
  a.subRR(EAX, ECX); a.negR(EAX);
  a.cmpRImm(EAX, 0); a.jg32('frr_qx_ok');
  a.xorRR(EAX, EAX);
  a.label('frr_qx_ok');
  // If qx == 0 -> strictly inside middle vertical band!
  a.testRR(EAX, EAX);
  a.jne32('frr_sdf');
  a.movRMem(EAX, 'v_ra'); a.jmp32('frr_put');

  a.label('frr_sdf');
  // d2 = qx*qx + qy*qy
  a.imulRR(EAX, EAX);
  a.movRMem(EBX, 'v_qy'); a.imulRR(EBX, EBX);
  a.addRR(EAX, EBX); // d2
  a.movRMem(EBX, 'v_r_in2');
  a.cmpRR(EAX, EBX);
  a.ja32('frr_edge');
  a.movRMem(EAX, 'v_ra'); a.jmp32('frr_put');

  a.label('frr_edge');
  a.movRMem(EBX, 'v_r_out2');
  a.cmpRR(EAX, EBX);
  a.jae32('frr_nx');
  // Anti-aliased edge alpha = (r_out2 - d2) * v_ra / (r_out2 - r_in2)
  a.push(ECX); a.push(EDX);
  a.subRR(EBX, EAX); // r_out2 - d2
  a.movRMem(EAX, 'v_ra');
  a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_r_out2');
  a.movRMem(ECX, 'v_r_in2');
  a.subRR(EBX, ECX);
  a.testRR(EBX, EBX); a.je32('frr_ed_z');
  a.cdq(); a.idivR(EBX);
  a.label('frr_ed_z');
  a.pop(EDX); a.pop(ECX);

  a.label('frr_put');
  a.cmpRImm(EAX, 255);
  a.jb32('frr_blend');
  a.movRMem(EAX, 'v_rc');
  a.movPtrR(EDI, EAX);
  a.jmp32('frr_nx');
  a.label('frr_blend');
  a.push(ECX); a.push(EDX);
  a.movRR(ECX, EAX); // alpha
  a.movRPtr(EAX, EDI); // bg
  a.movRMem(EBX, 'v_rc'); // fg
  a.call32('lerp_rgb');
  a.movPtrR(EDI, EAX);
  a.pop(EDX); a.pop(ECX);

  a.label('frr_nx');
  a.addRImm(EDI, 4);
  a.incR(ECX);
  a.jmp32('frr_x');
  a.label('frr_ny');
  a.incR(EDX);
  a.jmp32('frr_y');
  a.label('frr_done');
  a.ret();

  // ---- Anti-aliased circle (v_cx, v_cy, v_cr, v_rc, v_ra) -> BACK_BUF ----
  a.label('fill_circle_aa');
  a.movRMem(EAX, 'v_cx'); a.movRMem(EBX, 'v_cr'); a.subRR(EAX, EBX); a.decR(EAX); a.movMemR('v_rx', EAX);
  a.movRMem(EAX, 'v_cy'); a.subRR(EAX, EBX); a.decR(EAX); a.movMemR('v_ry', EAX);
  a.movRR(EAX, EBX); a.shlR(EAX, 1); a.addRImm(EAX, 2);
  a.movMemR('v_rw', EAX); a.movMemR('v_rh', EAX);
  a.movRMem(EAX, 'v_cr'); a.incR(EAX); a.movMemR('v_rr', EAX);
  a.call32('fill_round_rect');
  a.ret();

  // ---- Fast SWAR Packed 24-bit RGB Blend: EAX=bg, EBX=fg, ECX=alpha(0..255) -> EAX ----
  // Zero memory traffic, branchless, exact across all RGB values!
  a.label('lerp_rgb');
  a.push(EBX); a.push(ECX); a.push(EDX); a.push(ESI);
  a.movImm(EDX, 256); a.subRR(EDX, ECX); // EDX = inv (1..256)
  // Save bg/fg
  a.push(EAX); a.push(EBX);
  // Red + Blue packed: ((bg & 0x00FF00FF) * inv + (fg & 0x00FF00FF) * a) >> 8 & 0x00FF00FF
  a.andRImm(EAX, 0x00ff00ff);
  a.imulRR(EAX, EDX);
  a.andRImm(EBX, 0x00ff00ff);
  a.imulRR(EBX, ECX);
  a.addRR(EAX, EBX);
  a.shrR(EAX, 8);
  a.andRImm(EAX, 0x00ff00ff);
  a.movRR(ESI, EAX); // ESI = blended R & B
  // Green channel: ((bg & 0x0000FF00) * inv + (fg & 0x0000FF00) * a) >> 8 & 0x0000FF00
  a.pop(EBX); a.pop(EAX);
  a.andRImm(EAX, 0x0000ff00);
  a.imulRR(EAX, EDX);
  a.andRImm(EBX, 0x0000ff00);
  a.imulRR(EBX, ECX);
  a.addRR(EAX, EBX);
  a.shrR(EAX, 8);
  a.andRImm(EAX, 0x0000ff00);
  a.orRR(EAX, ESI);
  a.pop(ESI); a.pop(EDX); a.pop(ECX); a.pop(EBX);
  a.ret();

  // =========================================================================
  // CRISP 8x16 BIOS ROM TEXT RENDERER (1x & 2x headings!)
  // =========================================================================
  a.label('draw_text');
  a.movMemImm('v_tscale', 1);
  a.jmp32('dt_str_go');
  a.label('draw_text_2x');
  a.movMemImm('v_tscale', 2);
  a.label('dt_str_go');
  a.push(ESI);
  a.label('dts_lp');
  a.lodsb();
  a.cmpAlImm(0); a.je32('dts_done');
  a.andRImm(EAX, 0xff);
  a.movMemR('v_ch', EAX);
  a.call32('draw_char_step');
  a.jmp32('dts_lp');
  a.label('dts_done');
  a.pop(ESI);
  a.ret();

  a.label('draw_2digits');
  a.push(EAX); a.push(EBX); a.push(EDX);
  a.cdq(); a.movImm(EBX, 10); a.idivR(EBX);
  a.push(EDX);
  a.addRImm(EAX, 48); a.movMemR('v_ch', EAX); a.call32('draw_char_step');
  a.pop(EAX);
  a.addRImm(EAX, 48); a.movMemR('v_ch', EAX); a.call32('draw_char_step');
  a.pop(EDX); a.pop(EBX); a.pop(EAX);
  a.ret();

  a.label('draw_char_step');
  a.push(ESI); a.push(EDI); a.push(EAX); a.push(EBX); a.push(ECX); a.push(EDX);
  a.movRMem(EAX, 'v_ch');
  a.cmpRImm(EAX, 0x20); a.jb32('dc_spc');
  a.cmpRImm(EAX, 0x7e); a.jbe32('dc_ch_ok');
  a.label('dc_spc');
  a.movImm(EAX, 0x20);
  a.label('dc_ch_ok');
  a.subRImm(EAX, 0x20);
  a.shlR(EAX, 4); // * 16 bytes per glyph
  a.movLabel(ESI, 'tbl_font8x16');
  a.addRR(ESI, EAX);

  a.xorRR(EDX, EDX); // row 0..15
  a.label('dc_r');
  a.movzxRBytePtr(EBX, ESI); // 8-bit glyph mask
  a.incR(ESI);
  a.xorRR(ECX, ECX); // col 0..7
  a.label('dc_c');
  a.movImm(EAX, 0x80);
  a.push(ECX);
  // shift 0x80 right by CL
  a.db(0xd3, 0xe8); // shr eax, cl
  a.pop(ECX);
  a.testRR(EBX, EAX);
  a.je32('dc_skip');

  // Plot 1x1 or 2x2 pixel in BACK_BUF
  a.push(EBX); a.push(ECX); a.push(EDX);
  a.movRMem(EAX, 'v_tscale');
  a.cmpRImm(EAX, 2);
  a.je32('dc_plot2');

  // 1x1 crisp pixel (strictly clipped against screen AND v_tmax_x!)
  a.movRMem(EAX, 'v_ty'); a.addRR(EAX, EDX);
  a.cmpRImm(EAX, 0); a.jl32('dc_pd');
  a.movRMem(EBX, 'v_fb_h'); a.cmpRR(EAX, EBX); a.jge32('dc_pd');
  a.movRMem(EBX, 'v_fb_w'); a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_tx'); a.addRR(EBX, ECX);
  a.cmpRImm(EBX, 0); a.jl32('dc_pd');
  a.push(EAX);
  a.movRMem(EAX, 'v_fb_w'); a.cmpRR(EBX, EAX);
  a.pop(EAX);
  a.jge32('dc_pd');
  a.push(EAX);
  a.movRMem(EAX, 'v_tmax_x'); a.cmpRR(EBX, EAX);
  a.pop(EAX);
  a.jge32('dc_pd');
  a.addRR(EAX, EBX); a.shlR(EAX, 2); a.addRImm(EAX, BACK_BUF);
  a.movRR(EDI, EAX);
  a.movRMem(EAX, 'v_tc');
  a.movPtrR(EDI, EAX);
  a.jmp32('dc_pd');

  // 2x2 heading pixel block (for clean 16x32 splash title)
  a.label('dc_plot2');
  a.shlR(EDX, 1); // y0 = v_ty + row*2
  a.shlR(ECX, 1); // x0 = v_tx + col*2
  a.movRMem(EAX, 'v_ty'); a.addRR(EAX, EDX);
  a.cmpRImm(EAX, 0); a.jl32('dc_pd');
  a.movRMem(EBX, 'v_fb_h'); a.decR(EBX); a.cmpRR(EAX, EBX); a.jge32('dc_pd');
  a.movRMem(EBX, 'v_fb_w'); a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_tx'); a.addRR(EBX, ECX);
  a.cmpRImm(EBX, 0); a.jl32('dc_pd');
  a.addRR(EAX, EBX); a.shlR(EAX, 2); a.addRImm(EAX, BACK_BUF);
  a.movRR(EDI, EAX);
  a.movRMem(EAX, 'v_tc');
  a.movPtrR(EDI, EAX);
  a.movRR(EBX, EDI); a.addRImm(EBX, 4); a.movPtrR(EBX, EAX);
  a.movRMem(EBX, 'v_fb_w'); a.shlR(EBX, 2); a.addRR(EDI, EBX);
  a.movPtrR(EDI, EAX);
  a.movRR(EBX, EDI); a.addRImm(EBX, 4); a.movPtrR(EBX, EAX);

  a.label('dc_pd');
  a.pop(EDX); a.pop(ECX); a.pop(EBX);

  a.label('dc_skip');
  a.incR(ECX);
  a.cmpRImm(ECX, 8); a.jb32('dc_c');
  a.incR(EDX);
  a.cmpRImm(EDX, 16); a.jb32('dc_r');

  // Advance v_tx by 8 * scale
  a.movRMem(EAX, 'v_tscale');
  a.shlR(EAX, 3);
  a.movRMem(EBX, 'v_tx'); a.addRR(EBX, EAX); a.movMemR('v_tx', EBX);
  a.pop(EDX); a.pop(ECX); a.pop(EBX); a.pop(EAX); a.pop(EDI); a.pop(ESI);
  a.ret();

  // ---- Zero-Lag Dirty-Rect Cursor: ONLY restore/draw 14x20 patch on VRAM (1.1 KB!) ----
  a.label('restore_cursor_vram');
  a.push(ESI); a.push(EDI); a.push(EBX); a.push(ECX); a.push(EDX);
  a.xorRR(EDX, EDX);
  a.label('rcv_r');
  a.cmpRImm(EDX, CURSOR_H); a.jae32('rcv_done');
  a.movRMem(EAX, 'v_old_my'); a.addRR(EAX, EDX);
  a.cmpRImm(EAX, 0); a.jl32('rcv_nr');
  a.movRMem(EBX, 'v_fb_h'); a.cmpRR(EAX, EBX); a.jge32('rcv_done');
  a.push(EAX);
  a.movRMem(EBX, 'v_fb_w'); a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_old_mx'); a.addRR(EAX, EBX); a.shlR(EAX, 2);
  a.addRImm(EAX, BACK_BUF); a.movRR(ESI, EAX);
  a.pop(EAX);
  a.movRMem(EBX, 'v_fb_pitch'); a.imulRR(EAX, EBX);
  a.movRMem(EBX, 'v_old_mx'); a.shlR(EBX, 2); a.addRR(EAX, EBX);
  a.movRMem(EBX, 'v_fb_addr'); a.addRR(EAX, EBX); a.movRR(EDI, EAX);
  a.movImm(ECX, CURSOR_W);
  a.repMovsd();
  a.label('rcv_nr');
  a.incR(EDX);
  a.jmp32('rcv_r');
  a.label('rcv_done');
  a.pop(EDX); a.pop(ECX); a.pop(EBX); a.pop(EDI); a.pop(ESI);
  a.ret();

  // ---- Draw 14x20 Arrow Cursor DIRECTLY to VRAM ----
  a.label('draw_cursor_vram');
  a.push(ESI); a.push(EDI); a.push(EBX); a.push(ECX); a.push(EDX);
  a.movLabel(ESI, 'tbl_cursor');
  a.xorRR(EDX, EDX);
  a.label('cur_r');
  a.xorRR(ECX, ECX);
  a.label('cur_c');
  a.lodsb();
  a.andRImm(EAX, 0xff);
  a.testRR(EAX, EAX); a.je32('cur_sk');
  a.push(EAX);
  a.movRMem(EAX, 'v_my'); a.addRR(EAX, EDX);
  a.movRMem(EBX, 'v_fb_h');
  a.cmpRR(EAX, EBX); a.jae32('cur_pop_sk');
  a.movRMem(EBX, 'v_fb_pitch'); a.imulRR(EAX, EBX);
  a.push(EAX);
  a.movRMem(EAX, 'v_mx'); a.addRR(EAX, ECX);
  a.movRMem(EBX, 'v_fb_w');
  a.cmpRR(EAX, EBX); a.jae32('cur_pop2_sk');
  a.shlR(EAX, 2);
  a.pop(EBX); a.addRR(EAX, EBX);
  a.movRMem(EBX, 'v_fb_addr'); a.addRR(EAX, EBX); a.movRR(EDI, EAX);
  a.pop(EAX);
  a.cmpRImm(EAX, 1); a.jne32('cur_wh');
  a.movImm(EAX, 0x0f172a); a.jmp32('cur_wr');
  a.label('cur_wh');
  a.movImm(EAX, 0xffffff);
  a.label('cur_wr');
  a.movPtrR(EDI, EAX);
  a.jmp32('cur_sk');
  a.label('cur_pop2_sk'); a.pop(EAX);
  a.label('cur_pop_sk'); a.pop(EAX);
  a.label('cur_sk');
  a.incR(ECX); a.cmpRImm(ECX, CURSOR_W); a.jb32('cur_c');
  a.incR(EDX); a.cmpRImm(EDX, CURSOR_H); a.jb32('cur_r');
  a.pop(EDX); a.pop(ECX); a.pop(EBX); a.pop(EDI); a.pop(ESI);
  a.ret();

  // =========================================================================
  // CMOS RTC CLOCK READER (direct port 0x70/0x71 -> EBX=hour, ECX=min)
  // =========================================================================
  a.label('read_rtc_hhmm');
  // Read hours (reg 0x04) & minutes (reg 0x02)
  a.movImm(EAX, 0x04); a.outPortAl(0x70); a.inAlPort(0x71);
  a.andRImm(EAX, 0xff); a.call32('bcd_to_bin'); a.movRR(EBX, EAX);
  a.movImm(EAX, 0x02); a.outPortAl(0x70); a.inAlPort(0x71);
  a.andRImm(EAX, 0xff); a.call32('bcd_to_bin'); a.movRR(ECX, EAX);
  a.ret();
  a.label('bcd_to_bin');
  a.push(EBX);
  a.movRR(EBX, EAX); a.andRImm(EBX, 0x0f);
  a.shrR(EAX, 4); a.imulRImm(EAX, 10); a.addRR(EAX, EBX);
  a.pop(EBX);
  a.ret();

  // =========================================================================
  // PS/2 MOUSE & KEYBOARD HANDLERS (PM32 polling, zero-lag cursor path!)
  // =========================================================================
  a.label('handle_mouse_byte');
  a.andRImm(EAX, 0xff);
  a.push(EAX);
  a.movzxRByteMem(EBX, 'v_pkt_idx');
  a.cmpRImm(EBX, 0); a.jne32('hm_not0');
  a.pop(EAX);
  a.testAlImm(0x08); a.je32('hm_ret');
  a.movMemByteAl('v_pkt0');
  a.movByteMemImm('v_pkt_idx', 1);
  a.ret();
  a.label('hm_not0');
  a.cmpRImm(EBX, 1); a.jne32('hm_is2');
  a.pop(EAX);
  a.movMemByteAl('v_pkt1');
  a.movByteMemImm('v_pkt_idx', 2);
  a.ret();
  a.label('hm_is2');
  a.pop(EAX);
  a.movMemByteAl('v_pkt2');
  a.movByteMemImm('v_pkt_idx', 0);

  // X += signed dx
  a.movAlMem('v_pkt1'); a.movsxEaxAl();
  a.movRMem(EBX, 'v_mx'); a.addRR(EBX, EAX);
  a.cmpRImm(EBX, 0); a.jge32('hx_lo'); a.xorRR(EBX, EBX);
  a.label('hx_lo');
  a.movRMem(EAX, 'v_fb_w'); a.subRImm(EAX, 14);
  a.cmpRR(EBX, EAX); a.jle32('hx_hi'); a.movRR(EBX, EAX);
  a.label('hx_hi'); a.movMemR('v_mx', EBX);

  // Y -= signed dy
  a.movAlMem('v_pkt2'); a.movsxEaxAl();
  a.movRMem(EBX, 'v_my'); a.subRR(EBX, EAX);
  a.cmpRImm(EBX, 0); a.jge32('hy_lo'); a.xorRR(EBX, EBX);
  a.label('hy_lo');
  a.movRMem(EAX, 'v_fb_h'); a.subRImm(EAX, 20);
  a.cmpRR(EBX, EAX); a.jle32('hy_hi'); a.movRR(EBX, EAX);
  a.label('hy_hi'); a.movMemR('v_my', EBX);

  // Clear dirty flag; check rising-edge left button click
  a.movByteMemImm('v_dirty', 0);
  a.movzxRByteMem(EAX, 'v_pkt0'); a.andRImm(EAX, 1);
  a.movzxRByteMem(EBX, 'v_prev_btn');
  a.movMemByteAl('v_prev_btn');
  a.cmpRImm(EAX, 1); a.jne32('hm_fast_cur');
  a.cmpRImm(EBX, 0); a.jne32('hm_fast_cur');
  a.call32('handle_click');
  a.cmpByteMemImm('v_dirty', 1);
  a.jne32('hm_fast_cur');
  a.movByteMemImm('v_dirty', 0);
  a.call32('render_frame');
  a.ret();

  // Instant 1.1 KB cursor patch update (1000x faster than full redraw!)
  a.label('hm_fast_cur');
  a.call32('restore_cursor_vram');
  a.movRMem(EAX, 'v_mx'); a.movMemR('v_old_mx', EAX);
  a.movRMem(EAX, 'v_my'); a.movMemR('v_old_my', EAX);
  a.call32('draw_cursor_vram');
  a.label('hm_ret');
  a.ret();

  a.label('handle_click');
  // 0. If OS Update modal is open, route clicks exclusively to Agree / Disagree
  a.cmpByteMemImm('v_upd_open', 1); a.jne32('hc_topbar');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_up_y'); a.addRImm(EBX, 148); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.addRImm(EBX, 34); a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_up_x'); a.addRImm(EBX, 20); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.addRImm(EBX, 212); a.cmpRR(EAX, EBX); a.ja32('hc_up_chk_yes');
  a.movByteMemImm('v_upd_open', 0);
  a.movByteMemImm('v_dirty', 1);
  a.ret();
  a.label('hc_up_chk_yes');
  a.movRMem(EBX, 'v_up_x'); a.addRImm(EBX, 244); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.addRImm(EBX, 232); a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.call32('do_accept_update_restart');
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  // 1. Top Menu Bar (y < 36)
  a.label('hc_topbar');
  a.movRMem(EAX, 'v_my');
  a.cmpRImm(EAX, 36); a.jae32('hc_dock');
  // Hamburger Home (x < 114)
  a.movRMem(EAX, 'v_mx');
  a.cmpRImm(EAX, 114); a.ja32('hc_top_ver');
  a.movzxRByteMem(EAX, 'v_dash_open'); a.xorRImm(EAX, 1); a.movMemByteAl('v_dash_open');
  a.movByteMemImm('v_dirty', 1);
  a.ret();
  // Clicking version / Update indicator (x = 114..280) opens Update Popup
  a.label('hc_top_ver');
  a.cmpRImm(EAX, 280); a.ja32('hc_top_wifi');
  a.movByteMemImm('v_upd_open', 1);
  a.movByteMemImm('v_dirty', 1);
  a.ret();
  // Clicking Wi-Fi connection pill (x = W-240 .. W-152) opens Wi-Fi Connect window
  a.label('hc_top_wifi');
  a.movRMem(EBX, 'v_fb_w'); a.subRImm(EBX, 240);
  a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movRMem(EBX, 'v_fb_w'); a.subRImm(EBX, 152);
  a.cmpRR(EAX, EBX); a.jae32('hc_top_theme');
  a.movByteMemImm('v_sel', 6);
  a.movByteMemImm('v_dash_open', 0);
  a.movByteMemImm('v_win_open', 1);
  a.movByteMemImm('v_dirty', 1);
  a.ret();
  a.label('hc_top_theme');
  a.movzxRByteMem(EAX, 'v_theme'); a.xorRImm(EAX, 1); a.movMemByteAl('v_theme');
  a.call32('build_wallpaper');
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  // 2. Slim floating taskbar
  a.label('hc_dock');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_dock_y'); a.cmpRR(EAX, EBX); a.jb32('hc_menu');
  a.addRImm(EBX, 54); a.cmpRR(EAX, EBX); a.ja32('hc_menu');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_dock_x'); a.addRImm(EBX, 14); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.subRR(EAX, EBX);
  a.cmpRImm(EAX, 322); a.jae32('hc_ret');
  a.cdq(); a.movImm(EBX, 46); a.idivR(EBX); // 0..6
  a.cmpRImm(EAX, 0); a.jne32('hc_d_app');
  a.movzxRByteMem(EAX, 'v_dash_open'); a.xorRImm(EAX, 1); a.movMemByteAl('v_dash_open');
  a.movByteMemImm('v_dirty', 1);
  a.ret();
  a.label('hc_d_app');
  a.movMemByteAl('v_sel');
  a.movByteMemImm('v_dash_open', 0);
  a.movByteMemImm('v_win_open', 1);
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  // 3. Tall Startup Menu
  a.label('hc_menu');
  a.cmpByteMemImm('v_dash_open', 1); a.jne32('hc_win');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_menu_x'); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movRMem(ECX, 'v_menu_w'); a.addRR(EBX, ECX); a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_menu_y'); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movRMem(ECX, 'v_menu_h'); a.addRR(EBX, ECX); a.cmpRR(EAX, EBX); a.ja32('hc_ret');

  // Top-left Power Off button (y < menu_y + 52)
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_menu_y'); a.addRImm(EBX, 52);
  a.cmpRR(EAX, EBX); a.ja32('hc_menu_rows');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_menu_x'); a.addRImm(EBX, 134);
  a.cmpRR(EAX, EBX); a.ja32('hc_menu_close');
  a.call32('do_shutdown');
  a.ret();
  a.label('hc_menu_close');
  a.movRMem(EBX, 'v_menu_x'); a.movRMem(ECX, 'v_menu_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 50);
  a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movByteMemImm('v_dash_open', 0);
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  a.label('hc_menu_rows');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_menu_y'); a.addRImm(EBX, 80);
  a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.subRR(EAX, EBX);
  a.cdq(); a.movImm(EBX, 44); a.idivR(EBX); // 0..5
  a.cmpRImm(EAX, 5); a.ja32('hc_ret');
  a.incR(EAX);
  a.movMemByteAl('v_sel');
  a.movByteMemImm('v_dash_open', 0);
  a.movByteMemImm('v_win_open', 1);
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  // 4. Inside active window (Close button, Play Store Install/Open, Snake Start/Retry)
  a.label('hc_win');
  a.cmpByteMemImm('v_win_open', 1); a.jne32('hc_ret');
  // Close red circle dot (x=win_x+14..36, y=win_y+12..34)
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.addRImm(EBX, 14); a.cmpRR(EAX, EBX); a.jb32('hc_win_max');
  a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.ja32('hc_win_max');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 12); a.cmpRR(EAX, EBX); a.jb32('hc_win_max');
  a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.ja32('hc_win_max');
  a.movByteMemImm('v_win_open', 0);
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  // Green circular dot: toggle Fullscreen / Normal window (x=win_x+54..76, y=win_y+12..34)
  a.label('hc_win_max');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.addRImm(EBX, 54); a.cmpRR(EAX, EBX); a.jb32('hc_win_body');
  a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.ja32('hc_win_body');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 12); a.cmpRR(EAX, EBX); a.jb32('hc_win_body');
  a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.ja32('hc_win_body');
  a.movzxRByteMem(EAX, 'v_max'); a.xorRImm(EAX, 1); a.movMemByteAl('v_max');
  a.call32('calc_win_rect');
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  a.label('hc_win_body');
  // Play Store clickable rows (v_sel == 1, 5 rows starting at win_y+54, stride 44, h=38)
  a.cmpByteMemImm('v_sel', 1); a.jne32('hc_chk_sn');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movRMem(EBX, 'v_win_x'); a.movRMem(ECX, 'v_win_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 22);
  a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 54); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.subRR(EAX, EBX);
  // Row 0: Mist Browser (0..38) -> Lock on 1.0, GET/OPEN on 1.1+
  a.cmpRImm(EAX, 38); a.jae32('hc_st_r2');
  a.cmpByteMemImm('v_os_ver', 11); a.jae32('hc_st_br_unlk');
  a.movByteMemImm('v_upd_open', 1); a.movByteMemImm('v_dirty', 1); a.ret();
  a.label('hc_st_br_unlk');
  a.movzxRByteMem(EAX, 'v_installed'); a.testAlImm(4); a.jne32('hc_st_open_br');
  a.orRImm(EAX, 4); a.movMemByteAl('v_installed');
  a.movByteMemImm('v_dirty', 1); a.ret();
  a.label('hc_st_open_br');
  a.movByteMemImm('v_sel', 7);
  a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 2: Snake Game (88..126) -> Install then Open!
  a.label('hc_st_r2');
  a.cmpRImm(EAX, 88); a.jb32('hc_ret');
  a.cmpRImm(EAX, 126); a.jae32('hc_st_r3');
  a.movzxRByteMem(EAX, 'v_installed'); a.testAlImm(1); a.jne32('hc_st_open_sn');
  a.orRImm(EAX, 1); a.movMemByteAl('v_installed');
  a.movByteMemImm('v_dirty', 1); a.ret();
  a.label('hc_st_open_sn');
  a.movByteMemImm('v_sel', 2); a.call32('snake_reset');
  a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 3: Foggy Notes (132..170) -> Toggle install!
  a.label('hc_st_r3');
  a.cmpRImm(EAX, 132); a.jb32('hc_ret');
  a.cmpRImm(EAX, 170); a.jae32('hc_ret');
  a.movzxRByteMem(EAX, 'v_installed'); a.xorRImm(EAX, 2); a.movMemByteAl('v_installed');
  a.movByteMemImm('v_dirty', 1); a.ret();

  // Snake Start / Retry button click (v_sel == 2)
  a.label('hc_chk_sn');
  a.cmpByteMemImm('v_sel', 2); a.jne32('hc_chk_set');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.movRMem(ECX, 'v_win_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 118);
  a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.addRImm(EBX, 98); a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 50); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.addRImm(EBX, 36); a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.call32('snake_reset');
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  // Interactive Settings clickable rows (v_sel == 5)
  a.label('hc_chk_set');
  a.cmpByteMemImm('v_sel', 5); a.jne32('hc_chk_wifi');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movRMem(EBX, 'v_win_x'); a.movRMem(ECX, 'v_win_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 22);
  a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 54); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.subRR(EAX, EBX);
  // Row 0 (0..40): Theme toggle
  a.cmpRImm(EAX, 40); a.jae32('hc_set_r1');
  a.movzxRByteMem(EAX, 'v_theme'); a.xorRImm(EAX, 1); a.movMemByteAl('v_theme');
  a.call32('build_wallpaper'); a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 1 (46..86): Wallpaper cycle (0->1->2->0)
  a.label('hc_set_r1');
  a.cmpRImm(EAX, 46); a.jb32('hc_ret');
  a.cmpRImm(EAX, 86); a.jae32('hc_set_r2');
  a.movzxRByteMem(EAX, 'v_wall'); a.incR(EAX);
  a.cmpRImm(EAX, 3); a.jb32('hc_set_w_ok'); a.xorRR(EAX, EAX);
  a.label('hc_set_w_ok');
  a.movMemByteAl('v_wall');
  a.call32('build_wallpaper'); a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 2 (92..132): Window Fullscreen toggle
  a.label('hc_set_r2');
  a.cmpRImm(EAX, 92); a.jb32('hc_ret');
  a.cmpRImm(EAX, 132); a.jae32('hc_set_r3');
  a.movzxRByteMem(EAX, 'v_max'); a.xorRImm(EAX, 1); a.movMemByteAl('v_max');
  a.call32('calc_win_rect'); a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 3 (138..178): Restart (left button) vs Power Off (right button)
  a.label('hc_set_r3');
  a.cmpRImm(EAX, 138); a.jb32('hc_ret');
  a.cmpRImm(EAX, 178); a.jae32('hc_set_r4');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.movRMem(ECX, 'v_win_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 120);
  a.cmpRR(EAX, EBX); a.jae32('hc_set_off');
  a.movImm(EAX, 0xfe); a.outPortAl(0x64); a.cli(); a.hlt(); a.ret();
  a.label('hc_set_off');
  a.call32('do_shutdown'); a.ret();
  // Row 4 (184..224): TEST 1.0 (left) vs UPDATE 1.2 (right)
  a.label('hc_set_r4');
  a.cmpRImm(EAX, 184); a.jb32('hc_ret');
  a.cmpRImm(EAX, 224); a.jae32('hc_ret');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.movRMem(ECX, 'v_win_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 120);
  a.cmpRR(EAX, EBX); a.jae32('hc_set_upd_only');
  a.movByteMemImm('v_os_ver', 10);
  a.label('hc_set_upd_only');
  a.movByteMemImm('v_upd_open', 1);
  a.movByteMemImm('v_dirty', 1);
  a.ret();

  // Interactive Wi-Fi & Web clickable rows (v_sel == 6 and v_os_ver >= 11)
  a.label('hc_chk_wifi');
  a.cmpByteMemImm('v_sel', 6); a.jne32('hc_chk_browser');
  a.cmpByteMemImm('v_os_ver', 11); a.jb32('hc_ret');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movRMem(EBX, 'v_win_x'); a.movRMem(ECX, 'v_win_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 22);
  a.cmpRR(EAX, EBX); a.ja32('hc_ret');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EAX, 0); a.addRImm(EBX, 54); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.subRR(EAX, EBX);
  // Row 0 (0..40): Toggle Wi-Fi radio
  a.cmpRImm(EAX, 40); a.jae32('hc_wf_r1');
  a.movzxRByteMem(EAX, 'v_wifi_on'); a.xorRImm(EAX, 1); a.movMemByteAl('v_wifi_on');
  a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 1 (46..82): Network 0
  a.label('hc_wf_r1');
  a.cmpRImm(EAX, 46); a.jb32('hc_ret');
  a.cmpRImm(EAX, 82); a.jae32('hc_wf_r2');
  a.movByteMemImm('v_wifi_net', 0); a.movByteMemImm('v_wifi_on', 1);
  a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 2 (86..122): Network 1
  a.label('hc_wf_r2');
  a.cmpRImm(EAX, 86); a.jb32('hc_ret');
  a.cmpRImm(EAX, 122); a.jae32('hc_wf_r3');
  a.movByteMemImm('v_wifi_net', 1); a.movByteMemImm('v_wifi_on', 1);
  a.movByteMemImm('v_dirty', 1); a.ret();
  // Row 3 (126..162): Network 2
  a.label('hc_wf_r3');
  a.cmpRImm(EAX, 126); a.jb32('hc_ret');
  a.cmpRImm(EAX, 162); a.jae32('hc_ret');
  a.movByteMemImm('v_wifi_net', 2); a.movByteMemImm('v_wifi_on', 1);
  a.movByteMemImm('v_dirty', 1); a.ret();

  // Interactive Mist Browser clicks (v_sel == 7)
  a.label('hc_chk_browser');
  a.cmpByteMemImm('v_sel', 7); a.jne32('hc_ret');
  a.movRMem(EAX, 'v_my');
  a.movRMem(EBX, 'v_win_y'); a.addRImm(EBX, 54); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.subRR(EAX, EBX);
  // 0..34: Address bar -> STORE button on right returns to Play Store
  a.cmpRImm(EAX, 34); a.jae32('hc_br_wf');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.movRMem(ECX, 'v_win_w'); a.addRR(EBX, ECX); a.subRImm(EBX, 102);
  a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.movByteMemImm('v_sel', 1); a.movByteMemImm('v_dirty', 1); a.ret();
  // 40..76: Wi-Fi bar -> opens Connect Wi-Fi (v_sel=6)
  a.label('hc_br_wf');
  a.cmpRImm(EAX, 40); a.jb32('hc_ret');
  a.cmpRImm(EAX, 76); a.jae32('hc_br_tabs');
  a.movByteMemImm('v_sel', 6); a.movByteMemImm('v_dirty', 1); a.ret();
  // 84..112: 3 Tab buttons (win_x+22, +142, +262, width 110)
  a.label('hc_br_tabs');
  a.cmpRImm(EAX, 84); a.jb32('hc_ret');
  a.cmpRImm(EAX, 112); a.jae32('hc_ret');
  a.movRMem(EAX, 'v_mx');
  a.movRMem(EBX, 'v_win_x'); a.addRImm(EBX, 22); a.cmpRR(EAX, EBX); a.jb32('hc_ret');
  a.subRR(EAX, EBX);
  a.cmpRImm(EAX, 110); a.jae32('hc_br_t1');
  a.movByteMemImm('v_br_tab', 0); a.movByteMemImm('v_dirty', 1); a.ret();
  a.label('hc_br_t1');
  a.cmpRImm(EAX, 120); a.jb32('hc_ret');
  a.cmpRImm(EAX, 230); a.jae32('hc_br_t2');
  a.movByteMemImm('v_br_tab', 1); a.movByteMemImm('v_dirty', 1); a.ret();
  a.label('hc_br_t2');
  a.cmpRImm(EAX, 240); a.jb32('hc_ret');
  a.cmpRImm(EAX, 350); a.jae32('hc_ret');
  a.movByteMemImm('v_br_tab', 2); a.movByteMemImm('v_dirty', 1);
  a.label('hc_ret');
  a.ret();

  // Set 1 Keyboard scancodes
  a.label('handle_kbd_byte');
  a.andRImm(EAX, 0xff);
  a.testAlImm(0x80); a.jne32('hk_ret'); // ignore key-up break codes

  // If Update modal is open: Y/Enter agrees & restarts; N/Esc declines
  a.cmpByteMemImm('v_upd_open', 1); a.jne32('hk_chk_sn_kbd');
  a.cmpAlImm(0x1c); a.je32('hk_up_yes'); // Enter
  a.cmpAlImm(0x15); a.je32('hk_up_yes'); // Y
  a.cmpAlImm(0x01); a.je32('hk_up_no');  // Esc
  a.cmpAlImm(0x31); a.je32('hk_up_no');  // N
  a.ret();
  a.label('hk_up_yes');
  a.call32('do_accept_update_restart'); a.call32('render_frame'); a.ret();
  a.label('hk_up_no');
  a.movByteMemImm('v_upd_open', 0); a.call32('render_frame'); a.ret();

  a.label('hk_chk_sn_kbd');
  // If Games/Snake window is open, route Arrows/WASD/Enter/Space straight to Snake!
  a.cmpByteMemImm('v_win_open', 1); a.jne32('hk_global');
  a.cmpByteMemImm('v_dash_open', 0); a.jne32('hk_global');
  a.cmpByteMemImm('v_sel', 2); a.jne32('hk_chk_st_ent');
  a.cmpAlImm(0x48); a.je32('hk_sn_u'); // Up
  a.cmpAlImm(0x11); a.je32('hk_sn_u'); // W
  a.cmpAlImm(0x50); a.je32('hk_sn_d'); // Down
  a.cmpAlImm(0x1f); a.je32('hk_sn_d'); // S
  a.cmpAlImm(0x4b); a.je32('hk_sn_l'); // Left
  a.cmpAlImm(0x1e); a.je32('hk_sn_l'); // A
  a.cmpAlImm(0x4d); a.je32('hk_sn_r'); // Right
  a.cmpAlImm(0x20); a.je32('hk_sn_r'); // D
  a.cmpAlImm(0x1c); a.je32('hk_sn_go'); // Enter
  a.cmpAlImm(0x39); a.je32('hk_sn_go'); // Space
  a.jmp32('hk_global');

  a.label('hk_sn_u');
  a.cmpMemImm('v_sn_dy', 1); a.je32('hk_ret');
  a.movMemImm('v_sn_dx', 0); a.movMemImm('v_sn_dy', -1); a.ret();
  a.label('hk_sn_d');
  a.cmpMemImm('v_sn_dy', -1); a.je32('hk_ret');
  a.movMemImm('v_sn_dx', 0); a.movMemImm('v_sn_dy', 1); a.ret();
  a.label('hk_sn_l');
  a.cmpMemImm('v_sn_dx', 1); a.je32('hk_ret');
  a.movMemImm('v_sn_dx', -1); a.movMemImm('v_sn_dy', 0); a.ret();
  a.label('hk_sn_r');
  a.cmpMemImm('v_sn_dx', -1); a.je32('hk_ret');
  a.movMemImm('v_sn_dx', 1); a.movMemImm('v_sn_dy', 0); a.ret();
  a.label('hk_sn_go');
  a.call32('snake_reset'); a.call32('render_frame'); a.ret();

  a.label('hk_chk_st_ent');
  // Enter in Play Store installs or opens Mist Browser (on 1.1+)!
  a.cmpByteMemImm('v_sel', 1); a.jne32('hk_global');
  a.cmpAlImm(0x1c); a.jne32('hk_global');
  a.cmpByteMemImm('v_os_ver', 11); a.jae32('hk_st_unlk');
  a.movByteMemImm('v_upd_open', 1); a.call32('render_frame'); a.ret();
  a.label('hk_st_unlk');
  a.movzxRByteMem(EAX, 'v_installed'); a.testAlImm(4); a.jne32('hk_st_o');
  a.orRImm(EAX, 4); a.movMemByteAl('v_installed'); a.call32('render_frame'); a.ret();
  a.label('hk_st_o');
  a.movByteMemImm('v_sel', 7); a.call32('render_frame'); a.ret();

  a.label('hk_global');
  a.cmpAlImm(0x14); a.je32('hk_theme');   // T
  a.cmpAlImm(0x11); a.je32('hk_wall');    // W
  a.cmpAlImm(0x21); a.je32('hk_max');     // F
  a.cmpAlImm(0x23); a.je32('hk_menu');    // H
  a.cmpAlImm(0x32); a.je32('hk_menu');    // M
  a.cmpAlImm(0x19); a.je32('hk_power');   // P
  a.cmpAlImm(0x13); a.je32('hk_reboot');  // R
  a.cmpAlImm(0x16); a.je32('hk_upd');     // U (Test 1.0 -> 1.2 Update)
  a.cmpAlImm(0x01); a.je32('hk_esc');     // Esc
  a.cmpAlImm(0x02); a.je32('hk_1');
  a.cmpAlImm(0x03); a.je32('hk_2');
  a.cmpAlImm(0x04); a.je32('hk_3');
  a.cmpAlImm(0x05); a.je32('hk_4');
  a.cmpAlImm(0x06); a.je32('hk_5');
  a.cmpAlImm(0x07); a.je32('hk_6');
  a.cmpAlImm(0x4b); a.je32('hk_left');
  a.cmpAlImm(0x4d); a.je32('hk_right');
  a.cmpAlImm(0x0f); a.je32('hk_right');
  a.ret();

  a.label('hk_theme');
  a.movzxRByteMem(EAX, 'v_theme'); a.xorRImm(EAX, 1); a.movMemByteAl('v_theme');
  a.call32('build_wallpaper'); a.call32('render_frame'); a.ret();
  a.label('hk_wall');
  a.movzxRByteMem(EAX, 'v_wall'); a.incR(EAX);
  a.cmpRImm(EAX, 3); a.jb32('hk_w_ok'); a.xorRR(EAX, EAX);
  a.label('hk_w_ok');
  a.movMemByteAl('v_wall');
  a.call32('build_wallpaper'); a.call32('render_frame'); a.ret();
  a.label('hk_max');
  a.movzxRByteMem(EAX, 'v_max'); a.xorRImm(EAX, 1); a.movMemByteAl('v_max');
  a.call32('calc_win_rect'); a.call32('render_frame'); a.ret();
  a.label('hk_menu');
  a.movzxRByteMem(EAX, 'v_dash_open'); a.xorRImm(EAX, 1); a.movMemByteAl('v_dash_open');
  a.call32('render_frame'); a.ret();
  a.label('hk_esc');
  a.movByteMemImm('v_dash_open', 0); a.movByteMemImm('v_win_open', 0);
  a.call32('render_frame'); a.ret();
  a.label('hk_power'); a.call32('do_shutdown'); a.ret();
  a.label('hk_upd');
  a.movByteMemImm('v_os_ver', 10); a.movByteMemImm('v_upd_open', 1);
  a.call32('render_frame'); a.ret();
  a.label('hk_reboot');
  a.movImm(EAX, 0xfe); a.outPortAl(0x64); a.cli(); a.hlt(); a.ret();
  a.label('hk_1'); a.movImm(EAX, 1); a.jmp32('hk_open');
  a.label('hk_2'); a.movImm(EAX, 2); a.jmp32('hk_open');
  a.label('hk_3'); a.movImm(EAX, 3); a.jmp32('hk_open');
  a.label('hk_4'); a.movImm(EAX, 4); a.jmp32('hk_open');
  a.label('hk_5'); a.movImm(EAX, 5); a.jmp32('hk_open');
  a.label('hk_6'); a.movImm(EAX, 6); a.jmp32('hk_open');
  a.label('hk_left');
  a.movzxRByteMem(EAX, 'v_sel'); a.decR(EAX);
  a.cmpRImm(EAX, 1); a.jge32('hk_open'); a.movImm(EAX, 6); a.jmp32('hk_open');
  a.label('hk_right');
  a.movzxRByteMem(EAX, 'v_sel'); a.incR(EAX);
  a.cmpRImm(EAX, 6); a.jle32('hk_open'); a.movImm(EAX, 1);
  a.label('hk_open');
  a.movMemByteAl('v_sel');
  a.movByteMemImm('v_dash_open', 0);
  a.movByteMemImm('v_win_open', 1);
  a.call32('render_frame');
  a.label('hk_ret');
  a.ret();

  // =========================================================================
  // REAL ACPI POWER OFF + SAFE SHUTDOWN SCREEN
  // =========================================================================
  a.label('do_shutdown');
  a.movImm(EDI, BACK_BUF);
  a.movRMem(EAX, 'v_fb_w'); a.movRMem(EBX, 'v_fb_h'); a.imulRR(EAX, EBX);
  a.movRR(ECX, EAX); a.movImm(EAX, 0x05070c); a.repStosd();
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 112); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.subRImm(EAX, 10); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xf8fafc);
  a.movLabel(ESI, 'str_shutting'); a.call32('draw_text');
  a.call32('blit_backbuf');
  a.movImm(ECX, 0x1800000);
  a.label('sd_dl'); a.decR(ECX); a.jne32('sd_dl');

  // QEMU / Bochs / VirtualBox ACPI S5 shutdown ports
  a.movImm(EDX, 0x604);  a.movImm(EAX, 0x2000); a.outDxAx16();
  a.movImm(EDX, 0xb004); a.movImm(EAX, 0x2000); a.outDxAx16();
  a.movImm(EDX, 0x4004); a.movImm(EAX, 0x3400); a.outDxAx16();

  // Fallback powered-off screen
  a.movImm(EDI, BACK_BUF);
  a.movRMem(EAX, 'v_fb_w'); a.movRMem(EBX, 'v_fb_h'); a.imulRR(EAX, EBX);
  a.movRR(ECX, EAX); a.movImm(EAX, 0x000000); a.repStosd();
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 76); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.subRImm(EAX, 14); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0xe2e8f0);
  a.movLabel(ESI, 'str_off1'); a.call32('draw_text');
  a.movRMem(EAX, 'v_fb_w'); a.shrR(EAX, 1); a.subRImm(EAX, 72); a.movMemR('v_tx', EAX);
  a.movRMem(EAX, 'v_fb_h'); a.shrR(EAX, 1); a.addRImm(EAX, 14); a.movMemR('v_ty', EAX);
  a.movMemImm('v_tc', 0x64748b);
  a.movLabel(ESI, 'str_off2'); a.call32('draw_text');
  a.call32('blit_backbuf');

  a.label('sd_wait_r');
  a.inAlPort(0x64); a.testAlImm(0x01); a.je32('sd_wait_r');
  a.inAlPort(0x60);
  a.cmpAlImm(0x13); a.jne32('sd_wait_r'); // 'R'
  a.movImm(EAX, 0xfe); a.outPortAl(0x64);
  a.cli(); a.hlt(); a.ret();

  // =========================================================================
  // DATA SECTION (Variables, Tables, Copy)
  // =========================================================================
  a.align(4);
  a.label('rm_best_score'); a.dw(0);
  a.label('rm_best_mode');  a.dw(0);

  a.label('v_fb_addr');    a.dw(0);
  a.label('v_fb_addr_hi'); a.dw(0);
  a.label('v_fb_w');       a.dd(0);
  a.label('v_fb_h');       a.dd(0);
  a.label('v_fb_pitch');   a.dd(0);

  a.label('v_theme');     a.db(initTheme);
  a.label('v_wall');      a.db(0); // 0=Lake/Ridge, 1=Aurora Fjord, 2=Golden Sunset
  a.label('v_max');       a.db(0); // 0=Normal centered, 1=Fullscreen window
  a.label('v_sel');       a.db(1); // Play Store
  a.label('v_win_open');  a.db(0);
  a.label('v_dash_open'); a.db(1); // Tall Startup Menu OPEN by default!
  a.label('v_pkt_idx');   a.db(0);
  a.label('v_pkt0');      a.db(0);
  a.label('v_pkt1');      a.db(0);
  a.label('v_pkt2');      a.db(0);
  a.label('v_prev_btn');  a.db(0);
  a.label('v_dirty');     a.db(0);
  a.label('v_installed'); a.db(0); // bit0=Snake, bit1=Foggy Notes, bit2=Mist Browser
  a.label('v_sn_state');  a.db(0); // 0=ready, 1=playing, 2=gameover
  a.label('v_os_ver');    a.db(14); // 14=1.3.1, 13=1.3.0, 12=1.2, 11=1.1, 10=1.0
  a.label('v_upd_open');  a.db(0);
  a.label('v_boot_upd');  a.db(0);
  a.label('v_wifi_on');   a.db(1);
  a.label('v_wifi_net');  a.db(0);
  a.label('v_br_tab');    a.db(0);

  a.label('v_up_x'); a.dd(0);
  a.label('v_up_y'); a.dd(0);

  a.label('v_tmax_x'); a.dd(9999);
  a.label('v_st_i');   a.dd(0);
  a.label('v_gx');     a.dd(100);
  a.label('v_gy');     a.dd(120);
  a.label('v_fx');     a.dd(15);
  a.label('v_fy');     a.dd(5);
  a.label('v_nx');     a.dd(0);
  a.label('v_ny');     a.dd(0);
  a.label('v_sn_dx');  a.dd(1);
  a.label('v_sn_dy');  a.dd(0);
  a.label('v_sn_len'); a.dd(3);
  a.label('v_sn_score'); a.dd(0);
  a.label('v_sn_cnt'); a.dd(0);
  a.label('v_sn_rng'); a.dd(0x13579bdf);

  a.label('tbl_sn_x'); a.db(10, 9, 8); a.resb(61);
  a.label('tbl_sn_y'); a.db(5, 5, 5);  a.resb(61);

  a.label('v_mx'); a.dd(512);
  a.label('v_my'); a.dd(384);
  a.label('v_old_mx'); a.dd(512);
  a.label('v_old_my'); a.dd(384);
  a.label('v_last_min'); a.dd(99);
  a.label('v_poll_cnt'); a.dd(0);

  a.label('v_dock_x'); a.dd(0); a.label('v_dock_y'); a.dd(0);
  a.label('v_menu_x'); a.dd(0); a.label('v_menu_y'); a.dd(0);
  a.label('v_menu_w'); a.dd(0); a.label('v_menu_h'); a.dd(0);
  a.label('v_win_x');  a.dd(0); a.label('v_win_y');  a.dd(0);
  a.label('v_win_w');  a.dd(0); a.label('v_win_h');  a.dd(0);

  a.label('v_rx'); a.dd(0); a.label('v_ry'); a.dd(0);
  a.label('v_rw'); a.dd(0); a.label('v_rh'); a.dd(0);
  a.label('v_rr'); a.dd(0); a.label('v_rc'); a.dd(0); a.label('v_ra'); a.dd(255);
  a.label('v_r_in2'); a.dd(0); a.label('v_r_out2'); a.dd(0);
  a.label('v_abs_y'); a.dd(0); a.label('v_qy'); a.dd(0);
  a.label('v_cx'); a.dd(0); a.label('v_cy'); a.dd(0); a.label('v_cr'); a.dd(0); a.label('v_r2'); a.dd(0);
  a.label('v_tx'); a.dd(0); a.label('v_ty'); a.dd(0); a.label('v_tc'); a.dd(0);
  a.label('v_ch'); a.dd(0); a.label('v_tscale'); a.dd(1);
  a.label('v_lr_r'); a.dd(0); a.label('v_lr_g'); a.dd(0);
  a.label('v_ic_idx'); a.dd(0); a.label('v_ic_col'); a.dd(0);
  a.label('v_tmp_i'); a.dd(0); a.label('v_tmp_y'); a.dd(0); a.label('v_tmp_act'); a.dd(0);

  a.label('v_horizon'); a.dd(500);
  a.label('v_c_sky0'); a.dd(0); a.label('v_c_sky1'); a.dd(0);
  a.label('v_c_mtn0'); a.dd(0); a.label('v_c_mtn1'); a.dd(0);
  a.label('v_c_lak0'); a.dd(0); a.label('v_c_lak1'); a.dd(0);
  a.label('v_c_fog');  a.dd(0);

  a.label('v_glass'); a.dd(0); a.label('v_glass_a'); a.dd(214);
  a.label('v_card'); a.dd(0); a.label('v_hdr'); a.dd(0); a.label('v_bdr'); a.dd(0);
  a.label('v_ink'); a.dd(0); a.label('v_muted'); a.dd(0); a.label('v_idle'); a.dd(0);

  a.label('tbl_ridge_far');  for (const h of ridgeFar) a.dw(h);
  a.label('tbl_ridge_near'); for (const h of ridgeNear) a.dw(h);
  a.label('tbl_cursor'); a.db(...CURSOR_PIXELS);

  a.label('tbl_app_colors');
  a.dd(0x2563eb, 0x059669, 0xd97706, 0x4f46e5, 0x64748b, 0x0284c7);

  a.label('tbl_app_ptrs');
  a.refAbs32('s_n1'); a.refAbs32('s_n2'); a.refAbs32('s_n3');
  a.refAbs32('s_n4'); a.refAbs32('s_n5'); a.refAbs32('s_n6');
  a.refAbs32('s_n7');

  a.label('tbl_st_col');
  a.dd(0x0284c7, 0xea580c, 0x059669, 0xd97706, 0x16a34a);
  a.label('tbl_st_name');
  a.refAbs32('st_n0'); a.refAbs32('st_n1'); a.refAbs32('st_n2'); a.refAbs32('st_n3'); a.refAbs32('st_n4');
  a.label('tbl_st_sub');
  a.refAbs32('st_s0'); a.refAbs32('st_s1'); a.refAbs32('st_s2'); a.refAbs32('st_s3'); a.refAbs32('st_s4');

  a.label('tbl_win_l1');
  a.refAbs32('s_l1_1'); a.refAbs32('s_l1_2'); a.refAbs32('s_l1_3');
  a.refAbs32('s_l1_4'); a.refAbs32('s_l1_5'); a.refAbs32('s_l1_6');
  a.label('tbl_win_l2');
  a.refAbs32('s_l2_1'); a.refAbs32('s_l2_2'); a.refAbs32('s_l2_3');
  a.refAbs32('s_l2_4'); a.refAbs32('s_l2_5'); a.refAbs32('s_l2_6');
  a.label('tbl_win_c1');
  a.refAbs32('s_c1_1'); a.refAbs32('s_c1_2'); a.refAbs32('s_c1_3');
  a.refAbs32('s_c1_4'); a.refAbs32('s_c1_5'); a.refAbs32('s_c1_6');
  a.label('tbl_win_c2');
  a.refAbs32('s_c2_1'); a.refAbs32('s_c2_2'); a.refAbs32('s_c2_3');
  a.refAbs32('s_c2_4'); a.refAbs32('s_c2_5'); a.refAbs32('s_c2_6');
  a.label('tbl_win_c3');
  a.refAbs32('s_c3_1'); a.refAbs32('s_c3_2'); a.refAbs32('s_c3_3');
  a.refAbs32('s_c3_4'); a.refAbs32('s_c3_5'); a.refAbs32('s_c3_6');

  a.label('str_boot_title'); a.asciiZ('Foggy Book OS');
  a.label('str_boot_sub');   a.asciiZ('Starting HD desktop');
  a.label('str_boot_upd');   a.asciiZ('Updating OS 1.3.1 (data kept)');
  a.label('str_brand');      a.asciiZ('FOGI OS');
  a.label('str_v11');        a.asciiZ('v1.3.1 Main');
  a.label('str_v10_upd');    a.asciiZ('v1.0 [Update 1.3.1]');
  a.label('str_tb_wfon');    a.asciiZ('Wi-Fi:ON');
  a.label('str_tb_wfcon');   a.asciiZ('Connect');
  a.label('str_tb_wflk');    a.asciiZ('Wi-Fi');
  a.label('str_dark');       a.asciiZ('Dark');
  a.label('str_light');      a.asciiZ('Light');
  a.label('str_poweroff');   a.asciiZ('Power Off');
  a.label('str_x');          a.asciiZ('X');
  a.label('str_applib');     a.asciiZ('APP LIBRARY');
  a.label('str_menu_ftr');   a.asciiZ('[P] Off [T] Mode [H] Menu');
  a.label('str_win_hint');   a.asciiZ('[W] Wall [F] Full [T] Mode [U] Upd');
  a.label('str_shutting');   a.asciiZ('Shutting down Foggy Book OS...');
  a.label('str_off1');       a.asciiZ('FOGI OS Powered Off');
  a.label('str_off2');       a.asciiZ('Press R to restart');

  a.label('s_n1'); a.asciiZ('Play Store');
  a.label('s_n2'); a.asciiZ('Games (Snake)');
  a.label('s_n3'); a.asciiZ('Files');
  a.label('s_n4'); a.asciiZ('ISO Setup');
  a.label('s_n5'); a.asciiZ('Settings');
  a.label('s_n6'); a.asciiZ('Connect Wi-Fi');
  a.label('s_n7'); a.asciiZ('Mist Browser');

  a.label('st_n0'); a.asciiZ('Mist Browser');
  a.label('st_s0'); a.asciiZ('Built-in web browser - GET/OPEN');
  a.label('st_n1'); a.asciiZ('Google Chrome');
  a.label('st_s1'); a.asciiZ('Full Linux ISO: Play Store / Chrome');
  a.label('st_n2'); a.asciiZ('Snake Game');
  a.label('st_s2'); a.asciiZ('Playable arcade - click GET/OPEN');
  a.label('st_n3'); a.asciiZ('Foggy Notes');
  a.label('st_s3'); a.asciiZ('Light notes app - installable');
  a.label('st_n4'); a.asciiZ('Minecraft / Roblox');
  a.label('st_s4'); a.asciiZ('Full Linux ISO & external apps');

  a.label('s_btn_get');  a.asciiZ('GET');
  a.label('s_btn_open'); a.asciiZ('OPEN');
  a.label('s_btn_ok');   a.asciiZ('OK');
  a.label('s_btn_ext');  a.asciiZ('EXT');
  a.label('s_btn_lck');  a.asciiZ('1.1+');
  a.label('s_st_note');  a.asciiZ('Click GET on Browser or Snake, then OPEN!');

  a.label('s_br_store');  a.asciiZ('STORE');
  a.label('s_br_wf_on');  a.asciiZ('Wi-Fi Connected (Ready for Web)');
  a.label('s_br_wf_off'); a.asciiZ('Offline - Click WI-FI to connect');
  a.label('tbl_br_url');
  a.refAbs32('s_br_u0'); a.refAbs32('s_br_u1'); a.refAbs32('s_br_u2');
  a.label('s_br_u0'); a.asciiZ('mist://home  (Mist Browser 1.3.1)');
  a.label('s_br_u1'); a.asciiZ('mist://browsers  (Chrome & Firefox)');
  a.label('s_br_u2'); a.asciiZ('mist://full-iso  (Live Linux OS)');
  a.label('tbl_br_tab');
  a.refAbs32('s_br_t0'); a.refAbs32('s_br_t1'); a.refAbs32('s_br_t2');
  a.label('s_br_t0'); a.asciiZ('Home');
  a.label('s_br_t1'); a.asciiZ('Browsers');
  a.label('s_br_t2'); a.asciiZ('Full ISO');
  a.label('tbl_br_l1');
  a.refAbs32('s_br_0a'); a.refAbs32('s_br_1a'); a.refAbs32('s_br_2a');
  a.label('tbl_br_l2');
  a.refAbs32('s_br_0b'); a.refAbs32('s_br_1b'); a.refAbs32('s_br_2b');
  a.label('tbl_br_l3');
  a.refAbs32('s_br_0c'); a.refAbs32('s_br_1c'); a.refAbs32('s_br_2c');
  a.label('s_br_0a'); a.asciiZ('Mist Browser (FOGI OS 1.3.1 Built-in)');
  a.label('s_br_0b'); a.asciiZ('Installed from Play Store! Click tabs above.');
  a.label('s_br_0c'); a.asciiZ('Click WI-FI above to manage Wi-Fi networks.');
  a.label('s_br_1a'); a.asciiZ('Real Browsers in Full 64-bit ISO:');
  a.label('s_br_1b'); a.asciiZ('Chromium + Firefox ESR + Google Chrome');
  a.label('s_br_1c'); a.asciiZ('Open Google Play on Full ISO to launch/get!');
  a.label('s_br_2a'); a.asciiZ('Build Full Linux ISO: sh BUILD_OS.SH --build');
  a.label('s_br_2b'); a.asciiZ('Includes Google Play, Wi-Fi UI, Chrome & Wine');
  a.label('s_br_2c'); a.asciiZ('Click STORE top-right to go back to Play Store');

  a.label('s_set_theme'); a.asciiZ('Theme Mode');
  a.label('s_set_wall');  a.asciiZ('HD Wallpaper');
  a.label('s_set_win');   a.asciiZ('Window Size');
  a.label('s_set_pwr');   a.asciiZ('Power Controls');
  a.label('s_set_upd');   a.asciiZ('System Update');
  a.label('s_w_lake');    a.asciiZ('LAKE');
  a.label('s_w_aur');     a.asciiZ('AURORA');
  a.label('s_w_sun');     a.asciiZ('SUNSET');
  a.label('s_sz_nrm');    a.asciiZ('NORMAL');
  a.label('s_sz_ful');    a.asciiZ('FULL');
  a.label('s_btn_rst');   a.asciiZ('REBOOT');
  a.label('s_btn_off');   a.asciiZ('OFF');
  a.label('s_btn_t10');   a.asciiZ('TEST 1.0');
  a.label('s_btn_upd');   a.asciiZ('UPDATE');
  a.label('s_set_note');  a.asciiZ('Click TEST 1.0 or [U] for 1.3.1 Update!');

  a.label('s_up_title');  a.asciiZ('FOGI OS Update Available -> 1.3.1');
  a.label('s_up_l1');     a.asciiZ('Would you update your OS to FOGI OS 1.3.1?');
  a.label('s_up_l2');     a.asciiZ('No data will be removed, no setting will be reset.');
  a.label('s_up_l3');     a.asciiZ('Clicking Yes restarts the system only (not data).');
  a.label('s_up_no');     a.asciiZ('I Do not agree to update');
  a.label('s_up_yes');    a.asciiZ('Yes, I would like to update');

  a.label('s_sn_score'); a.asciiZ('SCORE: ');
  a.label('s_sn_rdy');   a.asciiZ('READY');
  a.label('s_sn_over');  a.asciiZ('GAME OVER');
  a.label('s_sn_play');  a.asciiZ('START');
  a.label('s_sn_rst');   a.asciiZ('RETRY');
  a.label('s_sn_ctrl');  a.asciiZ('Arrows / WASD move - Enter start');

  a.label('s_l1_1'); a.asciiZ('Play Store');
  a.label('s_l2_1'); a.asciiZ('Interactive apps & games');
  a.label('s_c1_1'); a.asciiZ('Install Snake Game here');
  a.label('s_c2_1'); a.asciiZ('Click OPEN to play');
  a.label('s_c3_1'); a.asciiZ('Minecraft/Roblox: external');

  a.label('s_l1_2'); a.asciiZ('Snake Arcade');
  a.label('s_l2_2'); a.asciiZ('Real playable VM game');
  a.label('s_c1_2'); a.asciiZ('Arrows or WASD to move');
  a.label('s_c2_2'); a.asciiZ('Eat red apples to grow');
  a.label('s_c3_2'); a.asciiZ('Press Enter to restart');

  a.label('s_l1_3'); a.asciiZ('Volume: FOGI_OS_1_3_1');
  a.label('s_l2_3'); a.asciiZ('ISO-9660 + El Torito');
  a.label('s_c1_3'); a.asciiZ('FOGIBOOT.BIN 32 KB Main OS');
  a.label('s_c2_3'); a.asciiZ('BUILD_OS.SH  1-Step Full OS');
  a.label('s_c3_3'); a.asciiZ('BUILD_OS_DOC.TXT  Easy Wi-Fi');

  a.label('s_l1_4'); a.asciiZ(`Foggy Book OS (${edition.toUpperCase()})`);
  a.label('s_l2_4'); a.asciiZ('BUILD_OS.SH + BUILD_OS_DOC.TXT');
  a.label('s_c1_4'); a.asciiZ('vlc + gimp + firefox + libreoffice');
  a.label('s_c2_4'); a.asciiZ('install-chrome + install-vscode');
  a.label('s_c3_4'); a.asciiZ('install-minecraft + run-exe + wifi');

  a.label('s_l1_5'); a.asciiZ('Taskbar & Appearance');
  a.label('s_l2_5'); a.asciiZ(`Dock: ${settings.position.toUpperCase()} / ${settings.opacity}%`);
  a.label('s_c1_5'); a.asciiZ('Press T or click top-right');
  a.label('s_c2_5'); a.asciiZ('Press W for 3 HD wallpapers');
  a.label('s_c3_5'); a.asciiZ('Press F for full screen');

  a.label('tbl_wf_ssid');
  a.refAbs32('s_wf_s0'); a.refAbs32('s_wf_s1'); a.refAbs32('s_wf_s2');
  a.label('s_wf_s0'); a.asciiZ('Host Wi-Fi');
  a.label('s_wf_s1'); a.asciiZ('Home-5G');
  a.label('s_wf_s2'); a.asciiZ('Office-Guest');
  a.label('s_wf_rad'); a.asciiZ('Wi-Fi Radio (1.1+)');
  a.label('s_wf_on');  a.asciiZ('ON');
  a.label('s_wf_act'); a.asciiZ('ACTIVE');
  a.label('s_wf_sel'); a.asciiZ('SELECT');

  a.label('s_l1_6'); a.asciiZ('Main ISO UI + Linux Hardware Wi-Fi');
  a.label('s_l2_6'); a.asciiZ('32KB Main ISO (use BUILD_OS.SH for Wi-Fi)');
  a.label('s_c1_6'); a.asciiZ('Linux: sh BUILD_OS.SH + connect-wifi');
  a.label('s_c2_6'); a.asciiZ('Run: sh BUILD_OS.SH');
  a.label('s_c3_6'); a.asciiZ('Run: sudo lb build (Debian)');

  a.label('s_l1_6_lk'); a.asciiZ('Requires FOGI OS 1.1+');
  a.label('s_l2_6_lk'); a.asciiZ('Locked on FOGI OS 1.0');
  a.label('s_c1_6_lk'); a.asciiZ('Press U or click v1.0 in topbar');
  a.label('s_c2_6_lk'); a.asciiZ('Yes updates & restarts (no reset)');

  a.label('tbl_font8x16');
  a.db(...buildAsciiFont8x16Bytes());

  const fullImage = a.finalize(IMAGE_SIZE);

  // Clean 512-byte Hybrid MBR fallback (if booted as HDD rather than CD-ROM)
  const mbr = new Asm();
  mbr.jmpFar16(0x07c0, 0x0005);
  mbr.cli();
  mbr.r16_movAx(0x07c0); mbr.r16_movDsAx(); mbr.r16_movEsAx();
  mbr.r16_xorAxAx(); mbr.r16_movSsAx(); mbr.r16_movSp(0x7000);
  mbr.sti(); mbr.cld();
  mbr.r16_movAx(0x0003); mbr.int(0x10);
  mbr.r16_movSiLabel('ms');
  mbr.label('mlp'); mbr.db(0xac, 0x84, 0xc0); mbr.jeShort('mw');
  mbr.r16_movAh(0x0e); mbr.int(0x10); mbr.jmpShort('mlp');
  mbr.label('mw'); mbr.r16_xorAxAx(); mbr.int(0x16); mbr.int(0x19);
  mbr.label('ms'); mbr.asciiZ('FOGI OS HD - Mount ISO as CD-ROM (-cdrom / -boot d)');
  mbr.writeBootSig512();
  const mbrSector512 = mbr.finalize(512);

  return { fullImage, sectorCount512: IMAGE_SIZE / 512, mbrSector512 };
}
