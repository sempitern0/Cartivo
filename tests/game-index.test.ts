import { test } from "node:test";
import assert from "node:assert/strict";
import {
  byCrc,
  bySerial,
  officialTitle,
  parseGameIndex,
  thumbUrl,
  type GameIndex,
} from "../packages/storage/src/game-index.ts";

const sample = (): GameIndex => ({
  version: 1,
  system: "nes",
  source: "ede7f0e",
  games: [
    { name: "'89 Dennou Kyuusei Uranai (Japan)", region: "Japan" },
    {
      name: "Final Fantasy VII (USA) (Disc 1)",
      region: "USA",
      serial: "SCUS-94163",
      developer: "Square",
      year: 1997,
      players: 1,
    },
  ],
  crc: { "3577ab04:40976": 0, "0000000a:16": 1 },
  serial: { "SCUS-94163": [1] },
});

test("parseGameIndex accepts a valid index", () => {
  const index = parseGameIndex(JSON.parse(JSON.stringify(sample())), "nes");
  assert.ok(index);
  assert.equal(index.games.length, 2);
});

test("parseGameIndex rejects other versions, systems and broken tables", () => {
  const broken = [
    { ...sample(), version: 2 },
    { ...sample(), games: "x" },
    { ...sample(), crc: { "3577ab04:40976": 9 } },
    { ...sample(), serial: { X: [7] } },
    { ...sample(), games: [{ name: 3 }] },
    null,
    "x",
  ];
  for (const value of broken)
    assert.equal(parseGameIndex(value, "nes"), undefined);
  assert.equal(parseGameIndex(sample(), "snes"), undefined, "other system");
});

test("byCrc needs the CRC and the size", () => {
  const index = sample();
  assert.equal(byCrc(index, 0x3577ab04, 40976)?.region, "Japan");
  assert.equal(byCrc(index, 0x3577ab04, 40977), undefined);
  assert.equal(byCrc(index, 0x0a, 16)?.serial, "SCUS-94163", "zero padded");
});

test("bySerial normalises how a disc writes its serial", () => {
  const index = sample();
  assert.equal(bySerial(index, "scus_941.63")[0]?.serial, "SCUS-94163");
  assert.equal(bySerial(index, "SCUS-94163").length, 1);
  assert.deepEqual(bySerial(index, "SLUS-00001"), []);
});

test("officialTitle splits the title from its tags", () => {
  assert.deepEqual(officialTitle("Final Fantasy VII (USA) (Disc 1)"), {
    title: "Final Fantasy VII",
    detail: ["USA", "Disco 1"],
    disc: 1,
  });
  assert.deepEqual(officialTitle("Super Mario Bros. (World)"), {
    title: "Super Mario Bros.",
    detail: ["World"],
  });
  assert.deepEqual(officialTitle("Tetris (Japan) (Rev 1)").detail, [
    "Japan",
    "Rev 1",
  ]);
  assert.deepEqual(officialTitle("Sin etiquetas"), {
    title: "Sin etiquetas",
    detail: [],
  });
});

test("thumbUrl replaces the characters libretro-thumbnails cannot store", () => {
  assert.equal(
    thumbUrl("snes", "boxart", "Ren & Stimpy Show, The - Veediots! (USA)"),
    "https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/master/Named_Boxarts/Ren%20_%20Stimpy%20Show%2C%20The%20-%20Veediots!%20(USA).png",
  );
  assert.equal(
    thumbUrl("nes", "title", "A: B/C"),
    "https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Nintendo_Entertainment_System/master/Named_Titles/A_%20B_C.png",
  );
  assert.match(
    thumbUrl("ps1", "snap", "X")!,
    /Sony_-_PlayStation\/master\/Named_Snaps\/X\.png$/,
  );
  assert.equal(thumbUrl("desconocido", "boxart", "X"), undefined);
});
