// Which game the opened files are (ADR-024): the disc's own SYSTEM.CNF
// settles PlayStation or PS2, so the player is asked only when it cannot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { identifyGame } from "../apps/web/src/open-files.ts";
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

test("cartridges and unknown files need no reading", async () => {
  assert.equal(await consoleOf([file("a.gba", "x")], "ps1"), "gba");
  assert.equal(await consoleOf([file("s.bin", "x")]), "md");
  assert.equal(await consoleOf([file("notas.txt", "x")]), "unknown");
});
