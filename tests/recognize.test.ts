import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recognizeCartridge,
  recognizeDisc,
} from "../packages/storage/src/recognize.ts";
import type { GameIndex } from "../packages/storage/src/game-index.ts";

const index: GameIndex = {
  version: 1,
  system: "ps1",
  source: "ede7f0e",
  games: [
    {
      name: "Final Fantasy VII (USA) (Disc 1)",
      region: "USA",
      serial: "SCUS-94163",
    },
    {
      name: "Final Fantasy VII (USA) (Disc 2)",
      region: "USA",
      serial: "SCUS-94164",
    },
    {
      name: "Tetris (Japan)",
      region: "Japan",
      serial: "SLPS-00001",
      year: 1995,
    },
    { name: "Tetris (Japan) (Rev 1)", region: "Japan", serial: "SLPS-00001" },
    { name: "Juego A (Japan)", region: "Japan", serial: "SLPS-00002" },
    { name: "Juego B (Japan)", region: "Japan", serial: "SLPS-00002" },
  ],
  crc: { "0000002a:2048": 2 },
  serial: {
    "SCUS-94163": [1, 0],
    "SLPS-00001": [3, 2],
    "SLPS-00002": [4, 5],
  },
};

test("a cartridge is recognised by its CRC and size", () => {
  const found = recognizeCartridge(index, { crc: 0x2a, size: 2048 });
  assert.equal(found.status, "recognized");
  assert.equal(found.method, "crc");
  assert.equal(found.key, "crc:0000002a:2048");
  assert.equal(found.name, "Tetris (Japan)");
  assert.deepEqual(found.facts, {
    region: "Japan",
    serial: "SLPS-00001",
    year: 1995,
  });
  assert.deepEqual(recognizeCartridge(index, { crc: 0x2a, size: 4096 }), {
    status: "unknown",
  });
});

test("a disc is recognised by its boot track first, then by serial", () => {
  assert.equal(recognizeDisc(index, { crc: 0x2a, size: 2048 }).method, "crc");
  const bySerial = recognizeDisc(index, { size: 1, serial: "SCUS_941.63" });
  assert.equal(bySerial.method, "serial");
  assert.equal(bySerial.key, "serial:SCUS-94163");
});

test("a serial shared by discs or revisions of one game picks its first disc", () => {
  assert.equal(
    recognizeDisc(index, { size: 1, serial: "SCUS-94163" }).name,
    "Final Fantasy VII (USA) (Disc 1)",
  );
  assert.equal(
    recognizeDisc(index, { size: 1, serial: "SLPS-00001" }).name,
    "Tetris (Japan)",
  );
});

test("a serial shared by different games is not recognised", () => {
  assert.deepEqual(recognizeDisc(index, { size: 1, serial: "SLPS-00002" }), {
    status: "unknown",
  });
  assert.deepEqual(recognizeDisc(index, { size: 1 }), { status: "unknown" });
});

test("the boot track of a disc: its .cue's first file, an .m3u's first disc", async () => {
  const { bootTrack } = await import("../packages/storage/src/recognize.ts");
  const file = (name: string, text = "x") => new File([text], name);
  const bin = file("Juego (Track 1).bin");
  const cue = file("Juego.cue", 'FILE "Juego (Track 1).bin" BINARY\n');
  assert.deepEqual(await bootTrack([cue, bin, file("Juego (Track 2).bin")]), {
    file: bin,
    discs: 1,
  });
  const disc2 = file("Juego (Disc 2).cue", 'FILE "d2.bin" BINARY');
  const m3u = file("Juego.m3u", "Juego.cue\nJuego (Disc 2).cue\n");
  assert.deepEqual(await bootTrack([m3u, cue, bin, disc2, file("d2.bin")]), {
    file: bin,
    discs: 2,
  });
  const iso = file("Juego.iso");
  assert.deepEqual(await bootTrack([iso]), { file: iso, discs: 1 });
  assert.deepEqual(await bootTrack([file("Juego.chd")]), {
    compressed: true,
    discs: 1,
  });
  assert.deepEqual(
    await bootTrack([file("Juego.cue", 'FILE "falta.bin" BINARY')]),
    {
      discs: 1,
    },
  );
});

test("a game is looked up when never seen, or when unknown to an older index", async () => {
  const { needsLookup } = await import("../packages/storage/src/recognize.ts");
  const info = (status: "recognized" | "unknown", index: string) =>
    ({ status, fileName: "x", index, art: {} }) as const;
  assert.equal(needsLookup(undefined, undefined), true);
  assert.equal(needsLookup(info("unknown", "old"), "new"), true);
  assert.equal(needsLookup(info("unknown", "new"), "new"), false);
  assert.equal(needsLookup(info("recognized", "old"), "new"), false);
  // Before this visit read the index, nothing says it changed.
  assert.equal(needsLookup(info("unknown", "old"), undefined), false);
});
