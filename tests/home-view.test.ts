import { test } from "node:test";
import assert from "node:assert/strict";
import { featuredGame, homeRows } from "../apps/web/src/home-view.ts";
import { playLabel, type GameCard } from "../apps/web/src/library-view.ts";

const game = (
  hash: string,
  system: string,
  lastPlayedAt: number,
  extra: Partial<GameCard> = {},
): GameCard => ({
  hash,
  system,
  name: hash,
  size: 1,
  addedAt: 1,
  lastPlayedAt,
  ...extra,
});

test("the featured game is the most recently played visible one", () => {
  const games = [
    game("a", "nes", 10),
    game("b", "snes", 30, { hidden: true }),
    game("c", "gba", 20),
    game("d", "nes", 0),
  ];
  assert.equal(featuredGame(games)?.entry.hash, "c");
  assert.equal(featuredGame(games)?.system.id, "gba");
});

test("no featured game when nothing was played", () => {
  assert.equal(featuredGame([game("a", "nes", 0)]), undefined);
  assert.equal(featuredGame([]), undefined);
});

test("a game of an unknown console is never featured nor listed", () => {
  const games = [game("x", "virtualboy", 50), game("a", "nes", 10)];
  assert.equal(featuredGame(games)?.entry.hash, "a");
  assert.ok(
    homeRows(games).every((r) => r.items.every((i) => i.entry.hash !== "x")),
  );
});

test("rows: recent without the featured game, then one per console in system order", () => {
  const games = [
    game("ps2game", "ps2", 40),
    game("nes1", "nes", 30),
    game("gba1", "gba", 20),
    game("nes2", "nes", 0),
  ];
  const rows = homeRows(games);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["recent", "nes", "gba", "ps2"],
  );
  assert.equal(rows[0].title, "Seguir jugando");
  assert.equal(rows[0].shape, "landscape");
  assert.deepEqual(
    rows[0].items.map((i) => i.entry.hash),
    ["nes1", "gba1"],
  );
  assert.equal(rows[1].shape, "portrait");
  assert.equal(rows[1].title, "NES");
});

test("no recent row when only the featured game was played", () => {
  const rows = homeRows([game("a", "nes", 10), game("b", "nes", 0)]);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["nes"],
  );
});

test("hidden games are left out of every row", () => {
  const rows = homeRows([game("a", "nes", 10, { hidden: true })]);
  assert.deepEqual(rows, []);
});

test("a console row lists its games by last played, then by name", () => {
  const games = [
    game("Zelda", "nes", 0),
    game("Contra", "nes", 5),
    game("Abadía", "nes", 0),
    game("Metroid", "nes", 9),
  ];
  const row = homeRows(games).find((r) => r.id === "nes")!;
  assert.deepEqual(
    row.items.map((i) => i.entry.name),
    ["Metroid", "Contra", "Abadía", "Zelda"],
  );
});

test("the recent row holds at most ten games", () => {
  const games = Array.from({ length: 13 }, (_, i) =>
    game(`g${i}`, "nes", i + 1),
  );
  assert.equal(homeRows(games)[0].items.length, 10);
});

test("PS2's row is marked experimental", () => {
  const rows = homeRows([game("a", "ps2", 0), game("b", "nes", 0)]);
  assert.equal(rows.find((r) => r.id === "ps2")?.experimental, true);
  assert.equal(rows.find((r) => r.id === "nes")?.experimental, false);
});

test("a game whose resume state is from another core is labelled Jugar", () => {
  const entry = game("a", "nes", 10, { stateUnavailable: true });
  assert.equal(playLabel(entry), "Jugar");
});
