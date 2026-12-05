import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  appCredits,
  consoleNotes,
  coreCredits,
} from "../apps/web/src/about.ts";
import { availableSystems } from "../packages/runtime/src/systems.ts";

const publicFile = (href: string) =>
  new URL(`../apps/web/public/${href}`, import.meta.url);

test("Acerca de lists each core once, with the consoles it runs", () => {
  const credits = coreCredits(availableSystems());
  const labels = credits.map((c) => c.label);
  assert.equal(new Set(labels).size, labels.length);
  const sega = credits.find((c) => c.label.startsWith("Genesis Plus GX"));
  assert.deepEqual(sega?.consoles, ["Master System", "Mega Drive"]);
  const gameBoy = credits.find((c) => c.label.startsWith("SameBoy"));
  assert.deepEqual(gameBoy?.consoles, ["Game Boy", "Game Boy Color"]);
  // Every available console appears under at least one core.
  const named = new Set(credits.flatMap((c) => c.consoles));
  for (const system of availableSystems()) assert.ok(named.has(system.name));
});

test("Acerca de explains every console in plain words, with its logo", () => {
  for (const system of availableSystems()) {
    const note = consoleNotes[system.id];
    assert.ok(note, system.id);
    // Plain words: no file extensions or chip names.
    assert.doesNotMatch(note, /\.\w{2,4}\b|MBC|mapper|ROM|HLE/i, system.id);
    assert.ok(
      existsSync(
        new URL(
          `../apps/web/src/assets/consoles/${system.id}.webp`,
          import.meta.url,
        ),
      ),
      system.id,
    );
  }
});

test("Acerca de: a core's licences are listed once each", () => {
  for (const credit of coreCredits(availableSystems())) {
    const hrefs = credit.licenses.map((l) => l.href);
    assert.equal(new Set(hrefs).size, hrefs.length, credit.label);
  }
});

test("Acerca de links only licence files the build ships", () => {
  const hrefs = [
    ...coreCredits(availableSystems()).flatMap((c) => c.licenses),
    ...appCredits.flatMap((c) => c.licenses),
  ].map((l) => l.href);
  for (const href of hrefs) assert.ok(existsSync(publicFile(href)), href);
});
