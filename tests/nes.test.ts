import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { NesAdapter } from "../packages/adapters/src/jsnes.ts";
import {
  validateJsnesRom,
  validateRom,
} from "../packages/adapters/src/ines.ts";
import { controlDemo } from "../packages/fixtures/src/control-demo.ts";
import { neutral } from "../packages/input/src/nes-input.ts";
import { parseRequest as parseNesRequest } from "../packages/runtime/src/protocol.ts";
test("real NES fixture renders, responds to input, produces audio and restores SRAM", () => {
  const rom = controlDemo();
  assert.equal(
    createHash("sha256").update(rom).digest("hex"),
    "5e4c943666130bd0dba705b585bd029fc19f939a6509fc956d2ae443b09afd71",
  );
  const core = new NesAdapter(rom);
  let frame = core.advance(3);
  for (let i = 0; i < 19; i++) frame = core.advance(3);
  assert.ok(new Set(new Uint32Array(frame.pixels.buffer)).size >= 3);
  const before = createHash("sha256").update(frame.pixels).digest("hex");
  core.input({ ...neutral(), a: true, b: true, right: true });
  let peak = 0;
  for (let i = 0; i < 10; i++) {
    frame = core.advance(2);
    for (const value of frame.audio) {
      assert.ok(Number.isFinite(value));
      peak = Math.max(peak, Math.abs(value));
    }
  }
  assert.notEqual(
    createHash("sha256").update(frame.pixels).digest("hex"),
    before,
  );
  assert.ok(peak > 0.01);
  assert.equal(core.save()[0], 1);
  core.input(neutral());
  core.advance(2);
  core.input({ ...neutral(), a: true });
  core.advance(2);
  assert.equal(core.save()[0], 2);
  const restored = new NesAdapter(rom, core.save());
  for (let i = 0; i < 20; i++) restored.advance(3);
  assert.equal(restored.save()[0], 2);
});
test("only what keeps a cartridge from running is refused", () => {
  assert.equal(validateRom(controlDemo()).battery, true);
  assert.throws(() => validateRom(controlDemo().subarray(0, 20)), /incompleto/);
  const header = (changes: Record<number, number>) => {
    const rom = controlDemo();
    for (const [at, value] of Object.entries(changes)) rom[Number(at)] = value;
    return rom;
  };
  assert.throws(() => validateRom(header({ 6: 0x62 })), /mapper 6/);
  assert.throws(() => validateRom(header({ 6: 6 })), /trainer/);
  assert.throws(() => validateRom(header({ 7: 1 })), /recreativa/);
  // PAL, RAM size, four-screen: the core knows what to do with them.
  for (const changes of [{ 9: 1 }, { 8: 2 }, { 6: 0x4a }] as Record<
    number,
    number
  >[])
    assert.doesNotThrow(() => validateRom(header(changes)));
  assert.throws(() => new NesAdapter(controlDemo(), new Uint8Array(4)));
});
test("a header signed by an old tool and padding after the game are harmless", () => {
  const signed = controlDemo();
  signed.set(new TextEncoder().encode("DiskDude!"), 7);
  const padded = new Uint8Array(signed.length + 512);
  padded.set(signed);
  assert.deepEqual(validateRom(padded), validateRom(controlDemo()));
  const core = new NesAdapter(padded);
  const plain = new NesAdapter(controlDemo());
  for (const c of [core, plain]) for (let i = 0; i < 20; i++) c.advance(3);
  assert.deepEqual(core.lastFrame(), plain.lastFrame());
});
/** The demo with an NES 2.0 header: NTSC, 8 KB of battery RAM. */
function nes2(changes: Record<number, number> = {}) {
  const rom = controlDemo();
  rom[7] = 0x08;
  rom[10] = 0x70;
  rom[15] = 1; // standard pads
  for (const [at, value] of Object.entries(changes)) rom[Number(at)] = value;
  return rom;
}
test("NES 2.0 headers of the same cartridges are accepted and play", () => {
  const rom = nes2();
  const before = rom.slice();
  assert.deepEqual(validateRom(rom), validateRom(controlDemo()));
  const core = new NesAdapter(rom);
  const plain = new NesAdapter(controlDemo());
  for (const c of [core, plain]) {
    c.advance(3);
    c.input({ ...neutral(), a: true });
    c.advance(3);
  }
  assert.deepEqual(core.lastFrame(), plain.lastFrame());
  assert.equal(core.save()[0], 1);
  assert.deepEqual(rom, before, "the player's file is not touched");
});
test("NES 2.0 headers outside the admitted cartridges say why", () => {
  for (const [changes, reason] of [
    [{ 8: 0x01 }, /mapper 256/], // mapper bits 8–11
    [{ 9: 0x01 }, /incompleto/], // more than 4 MB of PRG
    [{ 9: 0x0f }, /tamaño/], // exponent notation
    [{ 7: 0x09 }, /recreativa/], // VS System
  ] as [Record<number, number>, RegExp][])
    assert.throws(() => validateRom(nes2(changes)), reason);
  for (const changes of [{ 12: 1 }, { 12: 2 }, { 10: 0x77 }, { 11: 7 }])
    assert.doesNotThrow(() => validateRom(nes2(changes)));
  assert.equal(validateRom(nes2({ 10: 0x90 })).largeSave, 32768);
});
test("JSNES keeps to the boards it was tested with and points to TetaNES", () => {
  const rom = controlDemo();
  rom[6] = 0x72;
  assert.equal(validateRom(rom).mapper, 7);
  assert.throws(() => validateJsnesRom(rom), /mapper 7.*TetaNES/);
  assert.throws(() => validateJsnesRom(nes2({ 10: 0x90 })), /TetaNES/);
});

test("worker protocol rejects malformed input and unbounded frame batches", () => {
  const r = {
    v: 1,
    session: "test",
    id: 1,
    command: "advance",
    count: 1,
    input: neutral(),
  };
  assert.equal(parseNesRequest(r), r);
  for (const bad of [
    { ...r, count: 4 },
    { ...r, input: { a: 1 } },
    { ...r, v: 2 },
    { ...r, id: -1 },
    { ...r, session: "" },
    { ...r, analog: { left: { x: 2, y: 0 }, right: { x: 0, y: 0 } } },
    { ...r, analog: "centred" },
  ])
    assert.throws(() => parseNesRequest(bad));
  const sticks = { left: { x: -1, y: 0.5 }, right: { x: 0, y: 0 } };
  assert.deepEqual(parseNesRequest({ ...r, analog: sticks }).analog, sticks);
});

test("larger cartridges on mappers 1–4 execute original fixture and restore SRAM", () => {
  const demo = controlDemo();
  for (const mapper of [1, 2, 3, 4]) {
    const prg = mapper === 3 ? 32768 : 65536;
    const chr = mapper === 3 ? 32768 : 8192;
    const rom = new Uint8Array(16 + prg + chr);
    rom.set(demo.subarray(0, 16));
    rom[4] = prg / 16384;
    rom[5] = chr / 8192;
    rom[6] = (mapper << 4) | 2;
    for (let bank = 0; bank < prg / 16384; bank++)
      rom.set(demo.subarray(16, 16 + 16384), 16 + bank * 16384);
    for (let c = 0; c < chr / 8192; c++)
      rom.set(demo.subarray(16 + 16384), 16 + prg + c * 8192);
    assert.equal(validateRom(rom).mapper, mapper);
    const core = new NesAdapter(rom);
    let frame = core.advance(3);
    for (let n = 0; n < 19; n++) frame = core.advance(3);
    assert.ok(
      new Set(new Uint32Array(frame.pixels.buffer)).size >= 3,
      `mapper ${mapper} renders`,
    );
    core.input({ ...neutral(), a: true });
    core.advance(3);
    assert.equal(core.save()[0], 1, `mapper ${mapper} writes SRAM`);
    const restored = new NesAdapter(rom, core.save());
    restored.advance(3);
    assert.equal(restored.save()[0], 1);
  }
});
