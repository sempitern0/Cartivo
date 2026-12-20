// Master System and Mega Drive with Genesis Plus GX (ADR-014): header
// validation and the original fixtures' oracles, against the committed build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  validateGgRom,
  validateMdRom,
  validateSmsRom,
} from "../packages/adapters/src/sega-header.ts";
import {
  GenesisPlusGxAdapter,
  prepareGenesis,
  provideGenesisBinary,
} from "../packages/adapters/src/genesis-plus-gx.ts";
import {
  mdControlDemo,
  smd,
} from "../packages/fixtures/src/md-control-demo.ts";
import {
  ggControlDemo,
  smsControlDemo,
} from "../packages/fixtures/src/sms-control-demo.ts";
import { libretroInputBits } from "../packages/adapters/src/wasm-host.ts";
import { neutral, type InputState } from "../packages/input/src/nes-input.ts";

provideGenesisBinary(
  readFileSync(
    new URL(
      "../cores/genesis-plus-gx/dist/genesis-plus-gx.wasm",
      import.meta.url,
    ),
  ),
);

const sha = (rom: Uint8Array) => createHash("sha256").update(rom).digest("hex");

test("the fixtures are stable and their headers validate", () => {
  assert.equal(
    sha(mdControlDemo()),
    "75ec14cc462057075c8352afee2806b201c15ea86049d7cad9c3564a17c7ef2b",
  );
  assert.equal(
    sha(smsControlDemo()),
    "e8d347fefc7a7cb5a725195981609e0320233a849b3d4ce1bf15d3221a3f2370",
  );
  assert.equal(
    sha(ggControlDemo()),
    "a54b3fe1df793b0bbb65a275917d3b5627b4fea2a0a470205e7c3caca207d8e5",
  );
  assert.deepEqual(validateMdRom(mdControlDemo()), {
    battery: true,
    title: "CARTIVO CONTROL DEMO",
  });
  assert.equal(validateSmsRom(smsControlDemo()).battery, true);
  assert.equal(validateGgRom(ggControlDemo()).battery, true);
});

test("unsupported or damaged Sega cartridges are refused with a reason", () => {
  const md = (at: number, text: string) => {
    const rom = mdControlDemo();
    rom.set(new TextEncoder().encode(text), at);
    return rom;
  };
  assert.throws(() => validateMdRom(new Uint8Array(0x100)), /pequeño/);
  assert.throws(() => validateMdRom(new Uint8Array(0x8000)), /cabecera/);
  assert.throws(() => validateMdRom(new Uint8Array(0x8000 + 512)), /cabecera/);
  assert.throws(() => validateMdRom(md(0x100, "SEGA 32X        ")), /32X/);
  assert.throws(() => validateMdRom(md(0, "SEGADISCSYSTEM")), /Mega-CD/);
  // PAL-only (Europe) is accepted: the core runs it at 50 Hz.
  assert.doesNotThrow(() => validateMdRom(md(0x1f0, "E  ")));
  assert.equal(validateMdRom(md(0x1f0, "UE ")).battery, true);

  assert.throws(() => validateSmsRom(new Uint8Array(0x1000)), /pequeño/);
  assert.throws(() => validateSmsRom(mdControlDemo()), /Mega Drive/);
  assert.throws(() => validateSmsRom(ggControlDemo()), /Game Gear.*\.gg/);
  assert.throws(() => validateGgRom(new Uint8Array(0x1000)), /pequeño/);
  assert.throws(() => validateGgRom(mdControlDemo()), /Mega Drive/);
  // Japanese carts may have no "TMR SEGA" header at all.
  assert.equal(validateSmsRom(new Uint8Array(0x8000)).battery, true);
});

test("buttons follow the libretro joypad order", () => {
  const only = (action: keyof InputState) =>
    libretroInputBits({ ...neutral(), [action]: true });
  assert.equal(only("b"), 1 << 0);
  assert.equal(only("y"), 1 << 1);
  assert.equal(only("select"), 1 << 2);
  assert.equal(only("a"), 1 << 8);
  assert.equal(only("l"), 1 << 10);
});

const rgb = (frame: Uint8ClampedArray, width: number, x: number, y: number) =>
  Array.from(frame.subarray((y * width + x) * 4, (y * width + x) * 4 + 3));

/** First pixel that differs from the backdrop at (0, 0). */
function spriteAt(frame: Uint8ClampedArray, width: number, height: number) {
  const backdrop = rgb(frame, width, 0, 0).join();
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (rgb(frame, width, x, y).join() !== backdrop) return { x, y };
  return undefined;
}

/** Shared oracle: D-pad moves, the counter button uses battery RAM. */
async function playthrough(
  system: "md" | "sms" | "gg",
  rom: Uint8Array,
  counterByte: number,
) {
  await prepareGenesis();
  const [width, height] = { md: [320, 224], sms: [256, 192], gg: [160, 144] }[
    system
  ];
  const core = new GenesisPlusGxAdapter(system, rom);
  assert.equal(core.saveBytes, 0x10000);
  assert.equal(core.battery, true);
  let frame = core.advance(3);
  for (let i = 0; i < 20; i++) frame = core.advance(3);
  assert.equal(frame.pixels.length, width * height * 4);
  const odd = rgb(frame.pixels, width, 0, 0); // erased RAM is $FF: odd
  const start = spriteAt(frame.pixels, width, height)!;
  core.input({ ...neutral(), right: true });
  for (let i = 0; i < 5; i++) core.advance(2);
  core.input(neutral());
  frame = core.advance(2);
  assert.ok(spriteAt(frame.pixels, width, height)!.x > start.x, "moved right");

  // The counter button (Mega Drive C, Master System 2) is Cartivo's A.
  core.input({ ...neutral(), a: true });
  core.advance(3);
  core.input(neutral());
  frame = core.advance(3);
  assert.equal(core.save()[counterByte], 0x00, "$FF + one press");
  const even = rgb(frame.pixels, width, 0, 0);
  assert.notDeepEqual(even, odd, "the backdrop follows the counter");

  let samples = 0;
  for (let i = 0; i < 20; i++) {
    const out = core.advance(3);
    samples += out.audio.length;
    assert.ok(out.audio.every(Number.isFinite));
  }
  assert.ok(
    Math.abs(samples - 48000) < 1000,
    `${samples} samples per 60 frames`,
  );

  const save = core.save();
  core.dispose();
  const again = new GenesisPlusGxAdapter(system, rom, save);
  for (let i = 0; i < 20; i++) frame = again.advance(3);
  assert.deepEqual(rgb(frame.pixels, width, 0, 0), even, "RAM read back");
  const t = performance.now();
  for (let i = 0; i < 100; i++) again.advance(3);
  console.log(
    `Genesis Plus GX (${system}) WASM en Node: ${((performance.now() - t) / 300).toFixed(2)} ms/frame`,
  );
  return again;
}

test("Mega Drive: six-button pad, SRAM and B backdrop", async () => {
  const core = await playthrough("md", mdControlDemo(), 1);
  const at = spriteAt(core.advance(1).pixels, 320, 224)!;
  core.input({ ...neutral(), b: true });
  const red = rgb(core.advance(2).pixels, 320, 0, 0);
  assert.ok(red[0] > 200 && red[1] === 0 && red[2] === 0, `B red: ${red}`);
  // A, X, Y, Z (on Cartivo's Y, L, X, R) recolour the sprite.
  const shades = new Set<string>();
  for (const button of ["y", "l", "x", "r"] as const) {
    core.input({ ...neutral(), [button]: true });
    shades.add(rgb(core.advance(2).pixels, 320, at.x, at.y).join());
  }
  assert.equal(shades.size, 4, "four different colours");
  core.dispose();
});

test("Master System: button 1 recolours, cartridge RAM survives", async () => {
  const core = await playthrough("sms", smsControlDemo(), 0);
  const at = spriteAt(core.advance(1).pixels, 256, 192)!;
  const white = rgb(core.advance(1).pixels, 256, at.x, at.y);
  core.input({ ...neutral(), b: true });
  const yellow = rgb(core.advance(2).pixels, 256, at.x, at.y);
  assert.deepEqual(white, [255, 255, 255]);
  assert.deepEqual(yellow, [255, 255, 0]);
  core.dispose();
});

test("Game Gear: LCD window, 12-bit colour, Start and cartridge RAM", async () => {
  const core = await playthrough("gg", ggControlDemo(), 0);
  assert.deepEqual(core.video, { width: 160, height: 144 });
  const at = spriteAt(core.advance(1).pixels, 160, 144)!;
  const held = (buttons: Partial<InputState>) => {
    core.input({ ...neutral(), ...buttons });
    return rgb(core.advance(2).pixels, 160, at.x, at.y);
  };
  assert.deepEqual(held({}), [255, 255, 255]);
  const [red, green, blue] = held({ b: true });
  // Half green: between the Master System's steps of 85.
  assert.ok(red === 255 && green > 125 && green < 150 && blue === 0, "orange");
  assert.deepEqual(held({ start: true }), [0, 255, 255], "Start");
  core.dispose();
});

/** The ROM with its last four bytes chosen so its CRC-32 is `target`. */
function withCrc(rom: Uint8Array, target: number): Uint8Array {
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
    return n;
  });
  const at = rom.length - 4;
  let crc = 0xffffffff;
  for (const byte of rom.subarray(0, at))
    crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
  let wanted = ~target >>> 0;
  for (let i = 0; i < 4; i++) {
    const n = table.findIndex((v) => v >>> 24 === wanted >>> 24);
    wanted = (((wanted ^ table[n]) << 8) | n) >>> 0;
  }
  const out = rom.slice();
  new DataView(out.buffer).setUint32(at, (wanted ^ crc) >>> 0, true);
  return out;
}

test("a Game Gear cartridge in Master System mode keeps its whole picture", async () => {
  await prepareGenesis();
  // The core knows these cartridges by checksum: our program, with the one
  // of a game that shipped that way.
  const rom = withCrc(smsControlDemo(), 0x59840fd6);
  assert.doesNotThrow(() => validateGgRom(rom));
  const core = new GenesisPlusGxAdapter("gg", rom);
  for (let i = 0; i < 20; i++) core.advance(3);
  assert.deepEqual(core.video, { width: 256, height: 192 });
  const at = spriteAt(core.advance(1).pixels, 256, 192)!;
  core.input({ ...neutral(), b: true });
  assert.deepEqual(
    rgb(core.advance(2).pixels, 256, at.x, at.y),
    [255, 255, 0],
    "Master System palette",
  );
  core.dispose();
});

test("Mega Drive modes come at their own size: H32, H40 and PAL V30", async () => {
  await prepareGenesis();
  const core = new GenesisPlusGxAdapter("md", mdControlDemo());
  for (let i = 0; i < 20; i++) core.advance(3);
  assert.deepEqual(core.video, { width: 320, height: 224 }, "H40, V28");
  // Holding Start switches the demo to H32: 256 pixels, not stretched.
  core.input({ ...neutral(), start: true });
  let frame = core.advance(3);
  assert.deepEqual(core.video, { width: 256, height: 224 }, "H32");
  assert.equal(frame.pixels.length, 256 * 224 * 4);
  core.input(neutral());
  frame = core.advance(3);
  assert.deepEqual(core.video, { width: 320, height: 224 }, "back to H40");
  core.dispose();
  // PAL V30: the 16 extra lines are shown, not cropped.
  const pal = new GenesisPlusGxAdapter("md", mdControlDemo({ pal: true }));
  for (let i = 0; i < 20; i++) frame = pal.advance(3);
  assert.deepEqual(pal.video, { width: 320, height: 240 }, "V30");
  assert.equal(frame.pixels.length, 320 * 240 * 4);
  pal.dispose();
});

test("Mega Drive: a .smd dump plays like the cartridge it copies", async () => {
  await prepareGenesis();
  const plain = new GenesisPlusGxAdapter("md", mdControlDemo());
  for (let i = 0; i < 20; i++) plain.advance(3);
  const expected = plain.lastFrame();
  plain.dispose(); // one game at a time in the core
  const copy = new GenesisPlusGxAdapter("md", smd(mdControlDemo()));
  for (let i = 0; i < 20; i++) copy.advance(3);
  assert.deepEqual(copy.lastFrame(), expected);
  copy.dispose();
});

test("Mega Drive: a cartridge without «SEGA» in its header still starts", async () => {
  await prepareGenesis();
  const rom = mdControlDemo();
  rom.fill(0x20, 0x100, 0x110);
  const core = new GenesisPlusGxAdapter("md", rom);
  for (let i = 0; i < 20; i++) core.advance(3);
  assert.ok(spriteAt(core.lastFrame(), 320, 224), "the program runs");
  core.dispose();
});
