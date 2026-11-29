import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error: a plain .mjs tool without types.
import { build, DATS } from "../tools/build-game-index.mjs";

/** A tiny libretro-database: one NES game, headered and headerless. */
function database() {
  const root = mkdtempSync(join(tmpdir(), "lrdb-"));
  const dat = "Nintendo - Nintendo Entertainment System";
  const write = (folder: string, text: string) => {
    mkdirSync(join(root, "metadat", folder), { recursive: true });
    writeFileSync(join(root, "metadat", folder, `${dat}.dat`), text);
  };
  write(
    "no-intro",
    `game (
\tname "Juego (World)"
\tregion "World"
\trom ( name "Juego (World).nes" size 40976 crc AAAA0001 )
)
game (
\tname "Juego (World)"
\tregion "World"
\trom ( name "Juego (World).unh" size 40960 crc BBBB0002 )
)`,
  );
  // No-Intro lists each dump as its own game; metadat names the headered one.
  write(
    "developer",
    `game (\n\tcomment "Juego (World)"\n\tdeveloper "Estudio"\n\trom ( crc AAAA0001 )\n)`,
  );
  write(
    "releaseyear",
    `game (\n\tcomment "Juego (World)"\n\treleaseyear "1990"\n\trom ( crc AAAA0001 )\n)`,
  );
  return root;
}

test("NES entries are keyed by the headerless dump and keep the game's facts", () => {
  const index = build(database(), "nes", DATS.nes, "test");
  assert.deepEqual(index.crc, { "bbbb0002:40960": 0 });
  assert.deepEqual(index.games[0], {
    name: "Juego (World)",
    region: "World",
    developer: "Estudio",
    year: 1990,
  });
});
