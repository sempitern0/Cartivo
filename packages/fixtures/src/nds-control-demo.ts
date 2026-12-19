/** Original Cartivo fixture, PolyForm Noncommercial-1.0.0 (repository LICENSE).
 * A Nintendo DS program for both CPUs, assembled here: no third-party ROM,
 * BIOS, library or artwork (the header's logo area is left blank).
 * Oracle (a 15-bit colour fills each screen, read back with 8 bits):
 * - top: dark blue; A red, B green, Start yellow, X magenta (in that order);
 * - bottom: grey; while touched, red = x / 8 and green = y / 8 (5 bits).
 * The ARM9 draws and reads the keys; the ARM7 reads X, Y and the stylus,
 * which only it can, and hands them over in main RAM.
 */
import { armEmitter } from "./arm.ts";

const ARM9 = 0x02000000;
const ARM7 = 0x037f8000;
/** Main RAM the ARM9 does not cache: what the ARM7 reports. */
const SHARED = 0x027ff400;
const [EXT, TOUCH_X, TOUCH_Y] = [0, 4, 8];
const IO = 0x04000000;

const rgb15 = (r: number, g: number, b: number) => r | (g << 5) | (b << 10);
export const NDS_DEMO_COLORS = {
  idle: rgb15(4, 4, 12),
  a: rgb15(31, 0, 0),
  b: rgb15(0, 31, 0),
  start: rgb15(31, 31, 0),
  x: rgb15(31, 0, 31),
  untouched: rgb15(12, 12, 12),
} as const;

const [R0, R1, R2, R3, R4, R5, R6, R8] = [0, 1, 2, 3, 4, 5, 6, 8];
const SP = 13;

function arm9(): Uint8Array {
  const m = armEmitter();
  m.li(SP, 0x02100000);
  m.li(R8, IO);
  m.li(R0, 0x8203); // POWCNT1: both screens and 2D engines, A on top
  m.li(R1, IO + 0x304);
  m.strh(R0, R1);
  m.li(R0, 0x00010000); // both engines: display on, no layers (backdrop)
  m.str(R0, R8, 0);
  m.li(R1, IO + 0x1000);
  m.str(R0, R1, 0);
  m.li(R4, 0x05000000); // backdrop of engine A, then of engine B
  m.li(R5, 0x05000400);
  m.li(R6, SHARED);

  m.label("frame");
  for (const [name, c] of [
    ["drawing", "ne"],
    ["blank", "eq"],
  ] as const) {
    m.label(name);
    m.ldrh(R0, R8, 4); // DISPSTAT, bit 0: vertical blank
    m.op("tst", 0, R0, 1);
    m.b(name, c);
  }
  // Pressed keys read 0: the last condition that holds wins.
  m.ldr(R0, R6, EXT);
  m.li(R2, NDS_DEMO_COLORS.idle);
  m.op("tst", 0, R0, 1);
  m.li(R2, NDS_DEMO_COLORS.x, "eq");
  m.li(R1, IO + 0x130); // KEYINPUT
  m.ldrh(R3, R1);
  for (const [bit, colour] of [
    [8, NDS_DEMO_COLORS.start],
    [2, NDS_DEMO_COLORS.b],
    [1, NDS_DEMO_COLORS.a],
  ]) {
    m.op("tst", 0, R3, bit);
    m.li(R2, colour, "eq");
  }
  m.strh(R2, R4);
  m.li(R2, NDS_DEMO_COLORS.untouched);
  m.op("tst", 0, R0, 0x40); // pen down reads 0
  m.b("bottom", "ne");
  // 12-bit readings, 16 units a pixel: /128 is a colour step per 8 pixels.
  m.ldr(R0, R6, TOUCH_X);
  m.reg("mov", R2, 0, R0, -7);
  m.ldr(R0, R6, TOUCH_Y);
  m.reg("mov", R0, 0, R0, -7);
  m.reg("orr", R2, R2, R0, 5);
  m.label("bottom");
  m.strh(R2, R5);
  m.b("frame");
  return m.link();
}

function arm7(): Uint8Array {
  const m = armEmitter();
  m.li(SP, 0x0380f000);
  m.li(R8, IO + 0x100);
  m.li(R6, SHARED);
  m.li(R5, IO + 0x1c0); // SPICNT, SPIDATA
  /** One byte over SPI to the touch controller; r0 = its answer. */
  let wait = 0;
  const spi = (byte: number, hold: boolean) => {
    m.li(R1, hold ? 0x8a01 : 0x8201); // enabled, touch controller, 2 MHz
    m.strh(R1, R5);
    m.op("mov", R0, 0, byte);
    m.strh(R0, R5, 2);
    const name = `spi${wait++}`;
    m.label(name);
    m.ldrh(R1, R5);
    m.op("tst", 0, R1, 0x80); // busy
    m.b(name, "ne");
    m.ldrh(R0, R5, 2);
  };
  /** A 12-bit conversion: 1 bit late, high byte first. */
  const measure = (channel: number, to: number) => {
    spi(channel, true);
    spi(0, true);
    m.op("and", R4, R0, 0x7f);
    spi(0, false);
    m.reg("mov", R0, 0, R0, -3);
    m.reg("orr", R0, R0, R4, 5);
    m.str(R0, R6, to);
  };
  m.label("poll");
  m.ldrh(R3, R8, 0x36); // EXTKEYIN: X, Y and the pen
  m.op("tst", 0, R3, 0x40);
  m.b("report", "ne");
  measure(0xd1, TOUCH_X);
  measure(0x91, TOUCH_Y);
  m.label("report");
  m.str(R3, R6, EXT);
  m.b("poll");
  return m.link();
}

const HEADER = 0x200;

/** CRC-16 of the header (reflected 0x8005, initial 0xFFFF). */
function crc16(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
  }
  return crc;
}

/** A homebrew cartridge («####»): the two programs after the header. */
export function ndsCartridge(
  nine: { bytes: Uint8Array; address: number },
  seven: { bytes: Uint8Array; address: number },
): Uint8Array {
  const align = (n: number) => Math.ceil(n / 0x200) * 0x200;
  const at7 = HEADER + align(nine.bytes.length);
  const end = at7 + align(seven.bytes.length);
  const rom = new Uint8Array(Math.max(end, 0x20000));
  const view = new DataView(rom.buffer);
  rom.set(new TextEncoder().encode("CARTIVO DEMO####"), 0);
  let field = 0x20;
  for (const [offset, { bytes, address }] of [
    [HEADER, nine],
    [at7, seven],
  ] as const) {
    for (const value of [offset, address, address, bytes.length]) {
      view.setUint32(field, value, true);
      field += 4;
    }
    rom.set(bytes, offset);
  }
  view.setUint32(0x80, end, true); // used size
  view.setUint32(0x84, HEADER, true); // header size
  view.setUint16(0x15e, crc16(rom.subarray(0, 0x15e)), true);
  return rom;
}

export const ndsControlDemo = (): Uint8Array =>
  ndsCartridge(
    { bytes: arm9(), address: ARM9 },
    { bytes: arm7(), address: ARM7 },
  );
