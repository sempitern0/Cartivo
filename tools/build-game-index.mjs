#!/usr/bin/env node
// Builds apps/web/public/game-index/<system>.json (ADR-025) from a local copy
// of libretro-database. Run by hand, never in CI; it needs no network:
//
//   git clone --depth 1 --filter=blob:none --sparse \
//     https://github.com/libretro/libretro-database.git db
//   git -C db sparse-checkout set --no-cone '/metadat/no-intro/*' '/metadat/redump/*' \
//     '/metadat/developer/*' '/metadat/publisher/*' '/metadat/genre/*' \
//     '/metadat/releaseyear/*' '/metadat/maxusers/*'
//   node tools/build-game-index.mjs db
//
// Cartridges are keyed by the CRC32 and size of the ROM as No-Intro lists it
// (NES without its iNES header: the ".unh" entry); discs by the CRC32 and
// size of their first Redump file (the boot track) and by serial.
// libretro-database is CC-BY-SA 4.0 (LICENSES.md).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const DATS = {
  nes: ["no-intro", "Nintendo - Nintendo Entertainment System"],
  snes: ["no-intro", "Nintendo - Super Nintendo Entertainment System"],
  gb: ["no-intro", "Nintendo - Game Boy"],
  gbc: ["no-intro", "Nintendo - Game Boy Color"],
  gba: ["no-intro", "Nintendo - Game Boy Advance"],
  nds: ["no-intro", "Nintendo - Nintendo DS"],
  sms: ["no-intro", "Sega - Master System - Mark III"],
  gg: ["no-intro", "Sega - Game Gear"],
  md: ["no-intro", "Sega - Mega Drive - Genesis"],
  n64: ["no-intro", "Nintendo - Nintendo 64"],
  ps1: ["redump", "Sony - PlayStation"],
  ps2: ["redump", "Sony - PlayStation 2"],
};
const FACTS = {
  developer: "developer",
  publisher: "publisher",
  genre: "genre",
  releaseyear: "year",
  maxusers: "players",
};
const MAX_TEXT = 255;

/** clrmamepro DAT → [{ field: value, rom: [{…}] }]. */
export function parseDat(text) {
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|\(|\)|[^\s()"]+/g) ?? [];
  let at = 0;
  const block = () => {
    const out = { rom: [] };
    while (at < tokens.length && tokens[at] !== ")") {
      const key = tokens[at++];
      if (tokens[at] === "(") {
        at++;
        const value = block();
        at++; // ")"
        if (key === "rom") out.rom.push(value);
        else out[key] = value;
      } else {
        const raw = tokens[at++] ?? "";
        out[key] = raw.startsWith('"') ? raw.slice(1, -1) : raw;
      }
    }
    return out;
  };
  const games = [];
  while (at < tokens.length) {
    const key = tokens[at++];
    if (tokens[at] !== "(") continue;
    at++;
    const value = block();
    at++;
    if (key === "game") games.push(value);
  }
  return games;
}

const clean = (value) =>
  typeof value === "string" && value.trim() && value.length <= MAX_TEXT
    ? value.trim()
    : undefined;
const normalSerial = (s) =>
  s.toUpperCase().replace(/_/g, "-").replace(/\./g, "");
const serials = (value) =>
  (value ?? "")
    .split(/\s*[,/]\s*/)
    .map((s) => s.trim())
    .filter((s) => /^[A-Z0-9-]{4,}$/i.test(s));

export function build(root, system, [group, dat], source) {
  const read = (folder) => {
    const path = join(root, "metadat", folder, `${dat}.dat`);
    return existsSync(path) ? parseDat(readFileSync(path, "utf8")) : [];
  };
  // Facts keyed by CRC and by the game's name (metadat DATs name it in
  // `comment`; NES lists the headered dump, which is a game of its own).
  const facts = new Map();
  const byName = new Map();
  for (const [folder, field] of Object.entries(FACTS))
    for (const game of read(folder)) {
      const crc = game.rom[0]?.crc?.toLowerCase();
      const raw = game[folder] ?? game.users;
      if (!crc || raw === undefined) continue;
      const value =
        field === "year" || field === "players" ? Number(raw) : clean(raw);
      if (value === undefined || Number.isNaN(value) || value === 0) continue;
      facts.set(crc, { ...facts.get(crc), [field]: value });
      const title = clean(game.comment);
      if (title) byName.set(title, { ...byName.get(title), [field]: value });
    }
  const games = [];
  const crc = {};
  const serial = {};
  for (const game of read(group)) {
    const name = clean(game.name);
    // NES: the headerless dump (.unh) is what Cartivo hashes.
    const rom =
      system === "nes"
        ? game.rom.find((r) => r.name?.endsWith(".unh"))
        : game.rom[0];
    if (!name || !rom?.crc || !rom.size) continue;
    const key = `${rom.crc.toLowerCase()}:${Number(rom.size)}`;
    const codes = serials(game.serial ?? rom.serial);
    // libretro repeats a disc once per serial variant: one entry, every serial.
    const known = crc[key];
    if (known !== undefined) {
      if (group === "redump")
        for (const code of codes) {
          const list = (serial[normalSerial(code)] ??= []);
          if (!list.includes(known)) list.push(known);
        }
      continue;
    }
    const entry = { name };
    const region = clean(game.region);
    if (region) entry.region = region;
    if (codes.length) entry.serial = codes[0];
    Object.assign(entry, {
      ...byName.get(name),
      ...facts.get(rom.crc.toLowerCase()),
      ...entry,
    });
    crc[key] = games.length;
    if (group === "redump")
      for (const code of codes) {
        const list = (serial[normalSerial(code)] ??= []);
        if (!list.includes(games.length)) list.push(games.length);
      }
    games.push(entry);
  }
  return { version: 1, system, source, games, crc, serial };
}

export { DATS };

/** Run as a script: node tools/build-game-index.mjs <libretro-database>. */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = process.argv[2];
  if (!root) {
    console.error("Uso: node tools/build-game-index.mjs <libretro-database>");
    process.exit(1);
  }
  const source = execFileSync("git", [
    "-C",
    root,
    "rev-parse",
    "--short=7",
    "HEAD",
  ])
    .toString()
    .trim();
  const out = new URL("../apps/web/public/game-index/", import.meta.url);
  mkdirSync(out, { recursive: true });
  for (const [system, dat] of Object.entries(DATS)) {
    const index = build(root, system, dat, source);
    writeFileSync(new URL(`${system}.json`, out), JSON.stringify(index));
    console.log(`${system}: ${index.games.length} juegos`);
  }
}
