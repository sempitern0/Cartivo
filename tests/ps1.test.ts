// PlayStation with PCSX-ReARMed and its HLE BIOS (ADR-015): the original
// PS-EXE fixture's oracle and the memory card, against the committed build.
// The program reaches the core through the VFS, like a disc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  PcsxRearmedAdapter,
  preparePcsx,
  providePcsxBinary,
} from "../packages/adapters/src/pcsx-rearmed.ts";
import { DiscImage } from "../packages/adapters/src/disc.ts";
import { ps1ControlDemo } from "../packages/fixtures/src/ps1-control-demo.ts";
import {
  ps1DiscChd,
  ps1DiscDemo,
  ps1TwoDiscDemo,
} from "../packages/fixtures/src/ps1-disc-demo.ts";
import { prepareDisc } from "../packages/runtime/src/prepare-rom.ts";
import { neutral, type InputState } from "../packages/input/src/nes-input.ts";

providePcsxBinary(
  readFileSync(
    new URL("../cores/pcsx-rearmed/dist/pcsx-rearmed.wasm", import.meta.url),
  ),
);

const exe = ps1ControlDemo();
const part = { name: "demo.exe", blob: new Blob([exe as BlobPart]) };
const demoDisc = () =>
  new DiscImage([part], part, (_, start, end) => exe.slice(start, end));

test("the fixture is a stable PS-EXE", () => {
  assert.equal(
    createHash("sha256").update(exe).digest("hex"),
    "ea036d97a786dbbaab466462f4ca515fb5ca2fa2b8db417201a3a0318404d60b",
  );
  assert.equal(new TextDecoder().decode(exe.subarray(0, 8)), "PS-X EXE");
  assert.equal(exe.length % 2048, 0);
});

/** Colour at (x, y) of a picture `width` pixels wide, as 0xRRGGBB. */
function pixel(frame: Uint8ClampedArray, x: number, y: number, width = 320) {
  const at = (y * width + x) * 4;
  return (frame[at] << 16) | (frame[at + 1] << 8) | frame[at + 2];
}

test("the HLE BIOS boots the program and the pad changes its colour", async () => {
  await preparePcsx();
  const core = new PcsxRearmedAdapter(demoDisc());
  const run = (input: Partial<InputState>) => {
    core.input({ ...neutral(), ...input });
    let frame = core.advance(3);
    for (let i = 0; i < 9; i++) frame = core.advance(3);
    return frame.pixels;
  };
  const idle = run({});
  // 15-bit colour widened by the core: 0x20 → 0x21, 0x60 → 0x63.
  assert.equal(pixel(idle, 160, 120), 0x212163);
  assert.equal(pixel(idle, 30, 30), 0xffffff);
  assert.equal(pixel(run({ b: true }), 160, 120), 0xff0000); // Cross
  assert.equal(pixel(run({ a: true }), 160, 120), 0x00ff00); // Circle
  assert.equal(pixel(run({ start: true }), 160, 120), 0xffff00);
  assert.ok(core.frameRate! > 59 && core.frameRate! < 61);
  core.dispose();
});

test("memory card 1 is the battery save and survives a new core", async () => {
  await preparePcsx();
  const core = new PcsxRearmedAdapter(demoDisc());
  assert.equal(core.saveBytes, 128 * 1024);
  assert.ok(core.battery);
  const card = core.save();
  card.set([0x4d, 0x43], 0); // "MC", a formatted card's first bytes
  core.dispose();
  const again = new PcsxRearmedAdapter(demoDisc(), card);
  assert.deepEqual(again.save().subarray(0, 2), Uint8Array.from([0x4d, 0x43]));
  again.dispose();
});

test("a CD image boots from its .cue with the track, or from the .bin alone", async () => {
  await preparePcsx();
  const { cue, bin } = ps1DiscDemo();
  // 24 raw MODE2/2352 sectors: ISO 9660 volume, SYSTEM.CNF and PSX.EXE.
  assert.equal(
    createHash("sha256").update(bin).digest("hex"),
    "8a02c389d29b20e90eb6ea6065fefceee2e1a553290ea5e29acc6e7a314f6b1e",
  );
  const sheet = new File([cue], "Cartivo Demo.cue");
  const track = new File([bin as BlobPart], "Cartivo Demo (Track 1).bin");
  const bytes = new Map<Blob, Uint8Array>([
    [sheet, new TextEncoder().encode(cue)],
    [track, bin],
  ]);
  const read = (blob: Blob, start: number, end: number) =>
    bytes.get(blob)!.slice(start, end);
  const module = { prepare: preparePcsx };
  for (const [file, extra] of [
    [sheet, [track]],
    [track, []],
  ] as const) {
    const { disc } = await prepareDisc(module, file, extra, read);
    const core = new PcsxRearmedAdapter(disc);
    core.input({ ...neutral(), b: true });
    let frame = core.advance(3);
    for (let i = 0; i < 39; i++) frame = core.advance(3);
    assert.equal(pixel(frame.pixels, 160, 120), 0xff0000, file.name);
    core.dispose();
  }
});

const files = (list: { name: string; bytes: Uint8Array }[]) =>
  list.map(({ name, bytes }) => new File([bytes as BlobPart], name));

/** Runs a second of the program and returns the colour at the centre. */
function idleColour(core: PcsxRearmedAdapter) {
  core.input(neutral());
  let frame = core.advance(3);
  for (let i = 0; i < 19; i++) frame = core.advance(3);
  return pixel(frame.pixels, 160, 120);
}

test("an .m3u game boots disc 1, swaps to disc 2 and a new core boots it", async () => {
  await preparePcsx();
  const [m3u, ...rest] = files(ps1TwoDiscDemo());
  // Node has no FileReaderSync: the fixture's bytes are read from memory.
  const bytes = new Map(ps1TwoDiscDemo().map((f) => [f.name, f.bytes]));
  const read = (blob: Blob, start: number, end: number) =>
    (bytes.get((blob as File).name) ?? new Uint8Array(0)).slice(start, end);
  const { disc } = await prepareDisc(
    { prepare: async () => {} },
    m3u,
    rest,
    read,
  );
  const core = new PcsxRearmedAdapter(disc);
  assert.deepEqual(core.discs!.names, [
    "Cartivo Demo (Disc 1).cue",
    "Cartivo Demo (Disc 2).cue",
  ]);
  assert.equal(idleColour(core), 0x212163); // disc 1: dark blue
  const onDisc1 = core.snapshot();
  core.discs!.insert(1);
  assert.equal(core.discs!.current(), 1);
  assert.throws(() => core.discs!.insert(5), /disco 6/);
  // A Partida saved on disc 1 puts it back; the Worker reports the tray.
  core.restore(onDisc1);
  assert.equal(core.discs!.current(), 0);
  core.discs!.insert(1);
  core.dispose();
  // A reset makes a new core with the disc in the tray: disc 2, dark green.
  const again = new PcsxRearmedAdapter(disc.withFirst(1));
  assert.equal(again.discs!.current(), 1);
  assert.equal(idleColour(again), 0x216321);
  again.dispose();
});

test("a CHD image boots like its .cue", async () => {
  await preparePcsx();
  const chd = ps1DiscChd();
  const part = { name: "Cartivo Demo.chd", blob: new Blob([chd as BlobPart]) };
  const core = new PcsxRearmedAdapter(
    new DiscImage([part], part, (_, start, end) => chd.slice(start, end)),
  );
  assert.equal(idleColour(core), 0x212163);
  core.dispose();
});

test("display modes come at their own size: 320 and 256 wide, not stretched", async () => {
  await preparePcsx();
  const core = new PcsxRearmedAdapter(demoDisc());
  let frame = core.advance(3);
  for (let i = 0; i < 9; i++) frame = core.advance(3);
  assert.deepEqual(core.video, { width: 320, height: 240 });
  assert.equal(frame.pixels.length, 320 * 240 * 4);
  // Holding Triangle sets the 256-pixel mode; the square keeps its 32 pixels.
  core.input({ ...neutral(), x: true });
  for (let i = 0; i < 10; i++) frame = core.advance(3);
  assert.deepEqual(core.video, { width: 256, height: 240 });
  assert.equal(frame.pixels.length, 256 * 240 * 4);
  assert.equal(pixel(frame.pixels, 30, 30, 256), 0xffffff);
  assert.equal(pixel(frame.pixels, 50, 30, 256), 0x212163);
  core.dispose();
});

test("×2 internal resolution doubles the picture from the next frame, and back", async () => {
  await preparePcsx();
  const core = new PcsxRearmedAdapter(demoDisc());
  let frame = core.advance(3);
  for (let i = 0; i < 9; i++) frame = core.advance(3);
  assert.deepEqual(core.video, { width: 320, height: 240 });
  const square = pixel(frame.pixels, 30, 30);
  core.configure({ dithering: false, internalScale: 2 });
  core.advance(3);
  frame = core.advance(3);
  assert.deepEqual(core.video, { width: 640, height: 480 });
  assert.equal(frame.pixels.length, 640 * 480 * 4);
  // The same picture, twice as fine: the white square is at twice the place.
  assert.equal(pixel(frame.pixels, 61, 61, 640), square);
  core.configure({ dithering: true, internalScale: 1 });
  core.advance(3);
  core.advance(3);
  assert.deepEqual(core.video, { width: 320, height: 240 });
  core.dispose();
});

test("an .img boots like a .bin", async () => {
  await preparePcsx();
  const { bin } = ps1DiscDemo();
  const { disc } = await prepareDisc(
    { prepare: preparePcsx },
    new File([bin as BlobPart], "Juego.img"),
    [],
    (_, start, end) => bin.slice(start, end),
  );
  const core = new PcsxRearmedAdapter(disc);
  core.input({ ...neutral(), b: true });
  let frame = core.advance(3);
  for (let i = 0; i < 39; i++) frame = core.advance(3);
  assert.equal(pixel(frame.pixels, 160, 120), 0xff0000);
  core.dispose();
});
