// PS2 discs as Play! reads them (ADR-022 §3): one stream of sectors, with a
// CD dump (.cue with its .bin, MODE1 or MODE2) given as CD-ROM XA.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DiscImage, type ReadSync } from "../packages/adapters/src/disc.ts";
import { ps2DiscDevice } from "../packages/adapters/src/ps2-disc.ts";
import {
  ps2CueDemo,
  ps2DiscDemo,
} from "../packages/fixtures/src/ps2-control-demo.ts";
import type { DiscPart } from "../packages/storage/src/disc-identity.ts";

/** Blobs read synchronously from the bytes they were made of. */
function files(...entries: [name: string, bytes: Uint8Array | string][]) {
  const stored = new Map<Blob, Uint8Array>();
  let largest = 0;
  const parts: DiscPart[] = entries.map(([name, content]) => {
    const bytes =
      typeof content === "string" ? new TextEncoder().encode(content) : content;
    const blob = new Blob([bytes as BlobPart]);
    stored.set(blob, bytes);
    return { name, blob };
  });
  const read: ReadSync = (blob, start, end) => {
    largest = Math.max(largest, end - start);
    return stored.get(blob)!.slice(start, end);
  };
  return {
    device: (first = 0) =>
      ps2DiscDevice(new DiscImage(parts, parts[first], read)),
    largest: () => largest,
  };
}

/** Sector `lba`'s data as Play!'s CD-ROM XA reader takes it. */
const xa = (read: (at: number, size: number) => Uint8Array, lba: number) =>
  read(lba * 2352 + 24, 2048);

test("a single-file image is passed as it is, with its extension", () => {
  const iso = ps2DiscDemo();
  const device = files(["Juego.ISO", iso]).device();
  assert.equal(device.path, "/disc.iso");
  assert.equal(device.size, iso.length);
  assert.deepEqual(device.read(2048, 64), iso.slice(2048, 2048 + 64));
});

for (const mode of [1, 2] as const)
  test(`a MODE${mode} .cue/.bin reads as CD-ROM XA sectors, on demand`, () => {
    const iso = ps2DiscDemo();
    const { cue, bin } = ps2CueDemo(mode);
    const disc = files(["Juego.cue", cue], ["Cartivo PS2.bin", bin]);
    const device = disc.device();
    assert.equal(device.path, "/disc.iso");
    assert.equal(device.size, bin.length);
    for (const lba of [16, 20, 21])
      assert.deepEqual(
        xa(device.read, lba),
        iso.slice(lba * 2048, (lba + 1) * 2048),
        `sector ${lba}`,
      );
    // A read across sectors gives the same bytes as sector by sector.
    const whole = device.read(16 * 2352, 2 * 2352);
    assert.deepEqual(whole.slice(0, 2352), device.read(16 * 2352, 2352));
    assert.deepEqual(
      whole.slice(1000, 3000),
      device.read(16 * 2352 + 1000, 2000),
    );
    assert.equal(whole[15], 2, "every sector says MODE2");
    assert.ok(disc.largest() <= 4 * 2352, "only the sectors asked for");
  });

test("a lone .bin is a disc too", () => {
  const { bin } = ps2CueDemo(1);
  const device = files(["Juego.bin", bin]).device();
  assert.equal(device.path, "/disc.iso");
  assert.deepEqual(
    xa(device.read, 16).slice(1, 6),
    new TextEncoder().encode("CD001"),
  );
});

test("the tracks of a .cue follow one another, in its order", () => {
  const { bin } = ps2CueDemo(2);
  const audio = new Uint8Array(2352 * 2).fill(7);
  const cue =
    'FILE "Juego (Track 1).bin" BINARY\n  TRACK 01 MODE2/2352\n' +
    'FILE "Juego (Track 2).bin" BINARY\n  TRACK 02 AUDIO\n';
  const device = files(
    ["Juego (Track 2).bin", audio],
    ["Juego.cue", cue],
    ["Juego (Track 1).bin", bin],
  ).device(1);
  assert.equal(device.size, bin.length + audio.length);
  const across = device.read(bin.length - 8, 16);
  assert.deepEqual(across.slice(0, 8), bin.slice(-8));
  assert.deepEqual(across.slice(8), audio.slice(0, 8));
  assert.equal(device.read(device.size - 4, 100).length, 4, "ends at its end");
});
