// Which game the opened files are (ADR-024): the disc's own SYSTEM.CNF
// settles PlayStation or PS2, so the player is asked only when it cannot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { identifyGame } from "../apps/web/src/open-files.ts";
import { zipArchive } from "./zip-archive.ts";
import { controlDemo } from "../packages/fixtures/src/control-demo.ts";
import { gbControlDemo } from "../packages/fixtures/src/gb-control-demo.ts";
import { gbaControlDemo } from "../packages/fixtures/src/gba-control-demo.ts";
import {
  mdControlDemo,
  smd,
} from "../packages/fixtures/src/md-control-demo.ts";
import { n64ControlDemo } from "../packages/fixtures/src/n64-control-demo.ts";
import { ndsControlDemo } from "../packages/fixtures/src/nds-control-demo.ts";
import {
  ggControlDemo,
  smsControlDemo,
} from "../packages/fixtures/src/sms-control-demo.ts";
import { snesControlDemo } from "../packages/fixtures/src/snes-control-demo.ts";
import { system } from "../packages/runtime/src/systems.ts";
import {
  ps1DiscChd,
  ps1DiscDemo,
  ps1DiscIso,
  ps1TwoDiscDemo,
} from "../packages/fixtures/src/ps1-disc-demo.ts";
import {
  ps2CueDemo,
  ps2DiscDemo,
} from "../packages/fixtures/src/ps2-control-demo.ts";

const file = (name: string, content: Uint8Array | string) =>
  new File([content as BlobPart], name);
const consoleOf = async (files: File[], preferred?: string) => {
  const opened = await identifyGame(files, preferred && system(preferred));
  return opened.kind === "game" ? opened.game.system.id : opened.kind;
};

test("an image that says its console is never asked about", async () => {
  assert.equal(await consoleOf([file("a.iso", ps2DiscDemo())]), "ps2");
  assert.equal(await consoleOf([file("a.iso", ps1DiscIso())]), "ps1");
  // …even from the other console's «Añadir».
  assert.equal(await consoleOf([file("a.iso", ps2DiscDemo())], "ps1"), "ps2");
});

test("a .cue opens in the console its first track is for", async () => {
  for (const mode of [1, 2] as const) {
    const { cue, bin } = ps2CueDemo(mode);
    const files = [file("Cartivo PS2.bin", bin), file("a.cue", cue)];
    const opened = await identifyGame(files);
    assert.equal(opened.kind, "game");
    if (opened.kind !== "game") return;
    assert.equal(opened.game.system.id, "ps2");
    assert.equal(opened.game.file.name, "a.cue");
    assert.equal(opened.game.extra.length, 1);
  }
  const { cue, bin } = ps1DiscDemo();
  assert.equal(
    await consoleOf([
      file("Cartivo Demo (Track 1).bin", bin),
      file("a.cue", cue),
    ]),
    "ps1",
  );
  // A renamed track is still the one the sheet means.
  assert.equal(
    await consoleOf([file("otro.bin", ps2CueDemo(2).bin), file("a.cue", cue)]),
    "ps2",
  );
});

test("an .m3u boots by its first disc", async () => {
  const files = ps1TwoDiscDemo().map((f) => file(f.name, f.bytes));
  assert.equal(await consoleOf(files), "ps1");
});

test("a .cue without its tracks asks for them before anything else", async () => {
  const opened = await identifyGame([file("a.cue", ps2CueDemo(1).cue)]);
  assert.equal(opened.kind, "missing");
  if (opened.kind === "missing")
    assert.deepEqual(opened.missing, ["Cartivo PS2.bin"]);
});

test("what the disc does not say is asked, unless a console was chosen", async () => {
  const blank = file("a.iso", new Uint8Array(1 << 20));
  const chd = file("a.chd", ps1DiscChd());
  for (const unknown of [blank, chd]) {
    const opened = await identifyGame([unknown]);
    assert.equal(opened.kind, "ambiguous");
    if (opened.kind === "ambiguous")
      assert.deepEqual(
        opened.options.map((s) => s.id),
        ["ps1", "ps2"],
      );
    assert.equal(await consoleOf([unknown], "ps2"), "ps2");
  }
});

test("cartridges go by their extension; other files are unknown", async () => {
  assert.equal(await consoleOf([file("a.gba", "x")], "ps1"), "gba");
  assert.equal(await consoleOf([file("s.bin", "x")]), "md");
  assert.equal(await consoleOf([file("notas.txt", "x")]), "unknown");
});

const opens = async (files: File[]) => {
  const opened = await identifyGame(files);
  assert.equal(opened.kind, "game");
  if (opened.kind !== "game") throw Error();
  return opened.game;
};

test("a .zip opens as the game inside, beside its notes", async () => {
  const rom = gbaControlDemo();
  for (const stored of [false, true]) {
    const zip = zipArchive(
      [
        { name: "Juego/leeme.txt", bytes: new Uint8Array(9) },
        { name: "Juego/Juego (España).gba", bytes: rom },
        { name: "__MACOSX/Juego/._Juego.gba", bytes: new Uint8Array(9) },
      ],
      { stored },
    );
    const game = await opens([file("Juego.zip", zip)]);
    assert.equal(game.system.id, "gba");
    assert.equal(game.file.name, "Juego (España).gba");
    // The same bytes, so the same saves as the unpacked file.
    assert.deepEqual(new Uint8Array(await game.file.arrayBuffer()), rom);
  }
});

test("a zipped disc keeps its tracks", async () => {
  const { cue, bin } = ps1DiscDemo();
  const game = await opens([
    file(
      "Demo.zip",
      zipArchive([
        { name: "Cartivo Demo (Track 1).bin", bytes: bin },
        { name: "Demo.cue", bytes: new TextEncoder().encode(cue) },
      ]),
    ),
  ]);
  assert.equal(game.system.id, "ps1");
  assert.equal(game.file.name, "Demo.cue");
  assert.equal(game.extra[0].size, bin.length);
});

test("an archive that cannot be opened says what to do", async () => {
  const rom = { name: "a.gba", bytes: gbaControlDemo() };
  const zip = zipArchive([rom]);
  const damaged = zip.slice();
  damaged.fill(0xff, 60, 200);
  for (const [name, bytes, reason] of [
    ["a.7z", new Uint8Array(8), /Descomprime «a\.7z»/],
    ["a.zip", zip.subarray(0, zip.length - 30), /dañado/],
    ["a.zip", damaged, /dañado/],
    ["a.zip", zipArchive([rom], { encrypted: true }), /contraseña/],
    [
      "a.zip",
      zipArchive([
        { name: "a.txt", bytes: rom.bytes },
        { name: "b.txt", bytes: rom.bytes },
      ]),
      /no contiene ningún juego/,
    ],
  ] as [string, Uint8Array, RegExp][])
    await assert.rejects(identifyGame([file(name, bytes)]), reason);
});

test("several games ask which one; only that one is unpacked", async () => {
  const opened = await identifyGame([
    file(
      "Pack.zip",
      zipArchive([
        { name: "b.sms", bytes: smsControlDemo() },
        { name: "a.gba", bytes: gbaControlDemo() },
      ]),
    ),
    file("c.nes", "NES\x1a"),
  ]);
  assert.equal(opened.kind, "several");
  if (opened.kind !== "several") return;
  assert.deepEqual(
    opened.games.map((g) => g.name),
    ["a.gba", "b.sms", "c.nes"],
  );
  const chosen = await Promise.all(opened.games[1].files.map((f) => f.open()));
  assert.equal((await opens(chosen)).system.id, "sms");
});

test("the discs of one game are one game, without an .m3u", async () => {
  const discs = ps1TwoDiscDemo()
    .filter((f) => !f.name.endsWith(".m3u"))
    .map((f) => file(f.name, f.bytes));
  const game = await opens(discs.reverse());
  assert.equal(game.system.id, "ps1");
  assert.match(game.file.name, /^Cartivo.*\.m3u$/);
  assert.doesNotMatch(game.file.name, /disc/i);
  const listed = (await game.file.text()).split("\n");
  assert.equal(listed.length, 2);
  assert.match(listed[0], /1.*\.cue$/);
  assert.equal(game.extra.length, discs.length);
});

test("the content corrects a wrong, shared or missing extension", async () => {
  for (const [name, bytes, id] of [
    ["sonic.sms", ggControlDemo(), "gg"],
    ["a.bin", smsControlDemo(), "sms"],
    ["a.bin", mdControlDemo(), "md"],
    ["a.md", smd(mdControlDemo()), "md"],
    ["a.rom", smd(mdControlDemo()), "md"],
    ["juego", gbaControlDemo(), "gba"],
    ["a.gba", ndsControlDemo(), "nds"],
    ["a.smc", controlDemo(), "nes"],
    ["a.nes", snesControlDemo(), "snes"],
    ["a.rom", n64ControlDemo(), "n64"],
    ["a.bin", ps1DiscDemo().bin, "ps1"],
  ] as [string, Uint8Array, string][])
    assert.equal(await consoleOf([file(name, bytes)]), id, name);
  // Consoles that run each other's cartridges go by the name.
  const color = gbControlDemo(true);
  color.set([0xce, 0xed, 0x66, 0x66], 0x104);
  assert.equal(await consoleOf([file("a.gb", color)]), "gb");
  assert.equal(await consoleOf([file("a.rom", color)]), "gbc");
});

test("the disc of another console is named, not asked about", async () => {
  const { cue, bin } = ps1DiscDemo();
  for (const [mark, name] of [
    ["SEGA SEGASATURN ", /Sega Saturn/],
    ["SEGADISCSYSTEM  ", /Mega-CD/],
  ] as const) {
    const track = bin.slice();
    track.set(new TextEncoder().encode(mark), 16);
    await assert.rejects(
      identifyGame([
        file("Cartivo Demo (Track 1).bin", track),
        file("a.cue", cue),
      ]),
      name,
    );
  }
});
