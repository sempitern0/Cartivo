// Nintendo DS (ADR-028): the cartridge check, the stylus and the two screens
// through melonDS itself, with Cartivo's own fixture.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ndsHeaderChecksum,
  validateNdsRom,
} from "../packages/adapters/src/nds-header.ts";
import {
  MelonDsAdapter,
  prepareMelonDs,
  provideMelonDsBinary,
} from "../packages/adapters/src/melonds.ts";
import { ndsControlDemo } from "../packages/fixtures/src/nds-control-demo.ts";
import { neutral } from "../packages/input/src/nes-input.ts";
import { parseRequest } from "../packages/runtime/src/protocol.ts";

/** A cartridge with a changed header, its checksum made good again. */
function changed(edit: (view: DataView) => void, size?: number) {
  const demo = ndsControlDemo();
  const rom = new Uint8Array(size ?? demo.length);
  rom.set(demo);
  const view = new DataView(rom.buffer);
  edit(view);
  view.setUint16(0x15e, ndsHeaderChecksum(rom), true);
  return rom;
}

test("the original DS fixture is accepted", () => {
  assert.deepEqual(validateNdsRom(ndsControlDemo()), { battery: true });
});

test("damaged, cut and foreign files are refused", () => {
  assert.throws(() => validateNdsRom(new Uint8Array(16)), /demasiado pequeño/);
  const bad = ndsControlDemo();
  bad[0] ^= 1;
  assert.throws(() => validateNdsRom(bad), /cabecera del cartucho está dañada/);
  assert.throws(
    () => validateNdsRom(changed((v) => v.setUint32(0x2c, 0x7fffffff, true))),
    /incompleto/,
  );
});

test("a DSi-only game is refused; one for both consoles is not", () => {
  assert.throws(
    () => validateNdsRom(changed((v) => v.setUint8(0x12, 3))),
    /DSi/,
  );
  assert.doesNotThrow(() =>
    validateNdsRom(changed((v) => v.setUint8(0x12, 2))),
  );
});

test("an encrypted copy is refused, a decrypted one is not", () => {
  const commercial = (first: number) =>
    changed((v) => {
      v.setUint32(0x20, 0x4000, true);
      v.setUint32(0x4000, first, true);
    });
  assert.throws(() => validateNdsRom(commercial(0x12345678)), /cifrada/);
  assert.doesNotThrow(() => validateNdsRom(commercial(0xe7ffdeff)));
});

async function boot() {
  provideMelonDsBinary(
    readFileSync(
      new URL("../cores/melonds/dist/melonds.wasm", import.meta.url),
    ),
  );
  await prepareMelonDs();
  const core = new MelonDsAdapter(ndsControlDemo());
  for (let i = 0; i < 10; i++) core.advance(3);
  return core;
}
/** RGB at the middle of a screen (0 top, 1 bottom), 5 bits per channel. */
function colour(pixels: Uint8ClampedArray, screen: 0 | 1) {
  const at = ((screen * 192 + 96) * 256 + 128) * 4;
  return [...pixels.subarray(at, at + 3)].map((c) => c >> 3);
}

test("the stylus reaches the game where it was put, and is lifted", async () => {
  const core = await boot();
  const idle = colour(core.lastFrame(), 1);
  core.touch({ x: 160.5 / 256, y: 80.5 / 192 });
  core.advance(3);
  const [red, green] = colour(core.advance(3).pixels!, 1);
  // The fixture paints x / 8 and y / 8; the real panel is not exact either.
  assert.ok(Math.abs(red - 20) <= 1, `red ${red}`);
  assert.ok(Math.abs(green - 10) <= 1, `green ${green}`);
  core.touch();
  core.advance(3);
  assert.deepEqual(colour(core.advance(3).pixels!, 1), idle);
  core.dispose();
});

test("L2 and R2 are the player's, never a DS button", async () => {
  const core = await boot();
  const before = core.lastFrame();
  core.input({ ...neutral(), l2: true, r2: true });
  core.advance(3);
  assert.deepEqual(core.advance(3).pixels, before);
  core.dispose();
});

test("the protocol takes a touch only with a batch of frames", () => {
  const request = (more: object) =>
    parseRequest({
      v: 1,
      session: "s",
      id: 1,
      command: "advance",
      count: 1,
      input: neutral(),
      ...more,
    });
  assert.deepEqual(request({ touch: { x: 0, y: 1 } }).touch, { x: 0, y: 1 });
  assert.equal(request({}).touch, undefined);
  for (const touch of [{ x: 1.1, y: 0 }, { x: NaN, y: 0 }, { x: 0 }, 3, null])
    assert.throws(() => request({ touch }), /Toque/);
  assert.throws(
    () => request({ command: "pause", touch: { x: 0, y: 0 } }),
    /Toque/,
  );
});
