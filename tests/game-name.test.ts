import { test } from "node:test";
import assert from "node:assert/strict";
import {
  artMessage,
  artNotice,
  displayName,
} from "../apps/web/src/game-name.ts";

test("a recognised game shows its official title and region, disc and serial", () => {
  const entry = {
    hash: "f".repeat(64),
    system: "ps1",
    name: "ff7.cue",
    size: 1,
    addedAt: 1,
    lastPlayedAt: 1,
    info: {
      status: "recognized" as const,
      name: "Final Fantasy VII (USA) (Disc 1)",
      fileName: "ff7.cue",
      index: "ede7f0e",
      facts: { region: "USA", serial: "SCUS-94163" },
      art: {},
    },
  };
  assert.deepEqual(displayName(entry), {
    title: "Final Fantasy VII",
    detail: "USA · Disco 1 · SCUS-94163",
  });
  const { info, ...plain } = entry;
  assert.deepEqual(displayName(plain), { title: "ff7.cue", detail: "" });
  assert.deepEqual(
    displayName({
      ...entry,
      info: { ...info, status: "unknown", name: undefined },
    }),
    { title: "ff7.cue", detail: "" },
  );
});

test("a file named like the catalogues shows its title, not its tags", () => {
  assert.deepEqual(displayName({ name: "Golden Sun (Spain) (Rev 1).gba" }), {
    title: "Golden Sun",
    detail: "Spain · Rev 1",
  });
  for (const name of ["mario.nes", "(Spain).gba", "Juego (v1.2) final.sfc"])
    assert.deepEqual(displayName({ name }), { title: name, detail: "" });
});

test("each missing image says why, in the player's words", () => {
  const info = (art: object, status = "recognized") =>
    ({ status, name: "X (World)", fileName: "x", index: "i", art }) as never;
  assert.equal(
    artMessage(info({ boxart: { state: "ok", attempts: 1 } })),
    undefined,
  );
  assert.equal(
    artMessage(info({ boxart: { state: "offline", attempts: 0 } })),
    "Sin conexión: la carátula se descargará cuando vuelva.",
  );
  assert.equal(
    artMessage(info({ boxart: { state: "server", attempts: 1 } })),
    "El servidor de carátulas no responde. Se reintentará.",
  );
  assert.equal(
    artMessage(info({ boxart: { state: "storage", attempts: 1 } })),
    "No hay espacio para guardar la carátula.",
  );
  assert.equal(
    artMessage(info({ boxart: { state: "missing", attempts: 1 } })),
    "No existe carátula para este juego.",
  );
  assert.equal(artMessage(info({})), "La carátula se descargará en breve.");
  assert.equal(
    artMessage(info({}, "unknown")),
    "Juego no reconocido: no hay carátula ni ficha.",
  );
  assert.equal(
    artMessage(info({}, "compressed")),
    "Formato comprimido: aún no se puede reconocer.",
  );
  assert.equal(artMessage(undefined), "Buscando el juego…");
  assert.equal(
    artMessage(info({}), "boxart", false),
    "La descarga de carátulas está desactivada en Ajustes.",
  );
});

test("the general notice speaks of every cover, with the same reasons", () => {
  assert.equal(
    artNotice("offline"),
    "Sin conexión: las carátulas se descargarán cuando vuelva.",
  );
  assert.equal(
    artNotice("server"),
    "El servidor de carátulas no responde. Se reintentará.",
  );
  assert.equal(
    artNotice("storage"),
    "No hay espacio para guardar las carátulas.",
  );
});
