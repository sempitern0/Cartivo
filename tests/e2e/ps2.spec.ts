import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { test, expect, type Page } from "./fixtures.ts";
import { openBackups, openOptions, openSaves, playing } from "./play.ts";
import { demoStarts as surfaceDemoStarts, shows } from "./surface.ts";

// WebGL2 in software on CI runners: one heavy test at a time (fixtures.ts).
test.use({ heavy: true });

// PlayStation 2 runs Play!: the console on its own thread (the page is
// cross-origin isolated, ADR-020) and its GS drawing with WebGL2 on the game
// canvas (ADR-017, ADR-022), with Cartivo's own program instead of a game.
// Oracle: dark blue, Cross red, Circle green, Start yellow.

const demoStarts = (page: Page) => surfaceDemoStarts(page, "PS2");

test("PS2 demo: the console runs on its thread and the pad recolours it", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  test.skip(
    !(await demoStarts(page)),
    "This engine offers no WebGL2 in a Worker here.",
  );
  await playing(page, 30);
  await expect(page.locator("canvas")).toHaveAttribute("width", "640");
  await expect(page.locator("canvas")).toHaveAttribute("height", "448");
  await expect.poll(() => shows(page, [33, 33, 99])).toBe(true);
  // Cross on the B position (K), Circle on A (L), Start on Enter.
  for (const [key, rgb] of [
    ["KeyK", [255, 0, 0]],
    ["KeyL", [0, 255, 0]],
    ["Enter", [255, 255, 0]],
  ] as const) {
    await page.keyboard.down(key);
    await expect.poll(() => shows(page, rgb)).toBe(true);
    await page.keyboard.up(key);
  }
  await expect.poll(() => shows(page, [33, 33, 99])).toBe(true);
  // The core's counters (cartivo_timing) reach «Rendimiento de la sesión».
  await openOptions(page);
  await page.getByText("Rendimiento de la sesión", { exact: true }).click();
  await expect(page.getByTestId("core-timing")).toContainText("GS (GPU)");
  expect(errors).toEqual([]);
});

test("PS2 keeps progress with Partidas: F5 saves and F9 loads", async ({
  page,
}) => {
  await page.goto("/");
  test.skip(!(await demoStarts(page)), "No WebGL2 in a Worker here.");
  await playing(page);
  await page.keyboard.press("F5");
  await expect(page.getByTestId("toast")).toContainText("ranura 1");
  await page.keyboard.press("F9");
  await expect(page.getByTestId("toast")).toContainText("Partida cargada");
  await playing(page);
  await openSaves(page);
  const slot = page.locator('[data-slot="1"]');
  await expect(slot).toContainText("Play!");
  // The preview is read back from the GPU surface when saving.
  await expect(slot.locator("canvas.thumb")).not.toHaveClass(/empty/);
});

test("a PS2 disc image boots from the player's file, read on demand", async ({
  page,
}) => {
  const { ps2DiscDemo } = await import(
    "../../packages/fixtures/src/ps2-control-demo.ts"
  );
  await page.goto("/");
  test.skip(!(await demoStarts(page)), "No WebGL2 in a Worker here.");
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Añadir juego" }).click();
  await (
    await chooser
  ).setFiles({
    name: "Demo original.iso",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(ps2DiscDemo()),
  });
  // Small enough for PlayStation, but its SYSTEM.CNF says PS2: no question.
  await playing(page, 30);
  await expect(
    page.getByRole("heading", { name: "Demo original.iso" }),
  ).toBeVisible();
  await expect.poll(() => shows(page, [33, 33, 99])).toBe(true);
  await page.keyboard.down("KeyK");
  await expect.poll(() => shows(page, [255, 0, 0])).toBe(true);
  await page.keyboard.up("KeyK");
});

for (const mode of [1, 2] as const)
  test(`a PS2 CD dump (.cue and .bin, MODE${mode}) boots without asking`, async ({
    page,
  }) => {
    const { ps2CueDemo } = await import(
      "../../packages/fixtures/src/ps2-control-demo.ts"
    );
    const { cue, bin } = ps2CueDemo(mode);
    await page.goto("/");
    test.skip(!(await demoStarts(page)), "No WebGL2 in a Worker here.");
    await page.goto("/");
    await page.locator("input[type=file]").setInputFiles([
      {
        name: "Demo original.cue",
        mimeType: "application/octet-stream",
        buffer: Buffer.from(cue),
      },
      {
        name: "Cartivo PS2.bin",
        mimeType: "application/octet-stream",
        buffer: Buffer.from(bin),
      },
    ]);
    await playing(page, 30);
    await expect.poll(() => shows(page, [33, 33, 99])).toBe(true);
    await page.keyboard.down("KeyK");
    await expect.poll(() => shows(page, [255, 0, 0])).toBe(true);
    await page.keyboard.up("KeyK");
  });

test("PS2 drawn at twice its resolution fills a canvas of that size", async ({
  page,
}) => {
  await page.goto("/");
  test.skip(
    !(await surfaceDemoStarts(page, "PS2", 2)),
    "No WebGL2 in a Worker here.",
  );
  await playing(page);
  await expect(page.locator("canvas")).toHaveAttribute("width", "1280");
  await expect(page.locator("canvas")).toHaveAttribute("height", "896");
  await expect.poll(() => shows(page, [33, 33, 99])).toBe(true);
  await page.keyboard.down("KeyK");
  await expect.poll(() => shows(page, [255, 0, 0])).toBe(true);
  await page.keyboard.up("KeyK");
  // The preview of a Partida keeps the console's own size.
  await page.keyboard.press("F5");
  await expect(page.getByTestId("toast")).toContainText("ranura 1");
});

/** Exports «Copias de partida» and returns the parsed copy. */
async function exportCard(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const chunks: Buffer[] = [];
  for await (const chunk of (await (await download).createReadStream())!)
    chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString()) as {
    format: string;
    game: string;
    sha256: string;
    data: string;
  };
}

/**
 * A card block (cores/play/src/card.h) holding one save, as its copy: the
 * save's folder, then its file, as Play!'s card is packed.
 */
function cardCopy(game: string) {
  const entry = (name: string, size: number) => {
    const path = Buffer.from(name);
    const bytes = Buffer.alloc(2 + path.length + 4);
    bytes.writeUInt16LE(path.length, 0);
    path.copy(bytes, 2);
    bytes.writeUInt32LE(size, 2 + path.length);
    return bytes;
  };
  const data = Buffer.from("Cartivo memory card");
  const head = Buffer.alloc(8);
  head.write("CMC1");
  head.writeUInt32LE(2, 4);
  const used = Buffer.concat([
    head,
    entry("BESCES-00000CARTIVO", 0xffffffff),
    entry("BESCES-00000CARTIVO/save.dat", data.length),
    data,
  ]);
  const block = Buffer.alloc(8 * 1024 * 1024);
  used.copy(block);
  return {
    used,
    copy: {
      format: "cartivo-ps2-card-v1",
      game,
      sha256: createHash("sha256").update(block).digest("hex"),
      data: used.toString("base64"),
    },
  };
}

test("the PS2 memory card goes through Play! and survives reopening the game", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  test.skip(!(await demoStarts(page)), "No WebGL2 in a Worker here.");
  await playing(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openBackups(page);
  // A game that never saved has an empty card: the magic and nothing else.
  const empty = await exportCard(page);
  expect(empty.format).toBe("cartivo-ps2-card-v1");
  expect(Buffer.from(empty.data, "base64").toString()).toBe("CMC1");
  // Imported, unpacked into Play!'s mc0 and packed again: the same save.
  const { used, copy } = cardCopy(empty.game);
  const file = testInfo.outputPath("card.json");
  writeFileSync(file, JSON.stringify(copy));
  await page.locator('input[type="file"][accept*="json"]').setInputFiles(file);
  await expect(page.getByText(/Copia importada/)).toBeVisible();
  expect((await exportCard(page)).data).toBe(used.toString("base64"));
  // Kept like battery RAM: back from the start, the card is still there.
  await page.goto("/");
  test.skip(!(await demoStarts(page)), "No WebGL2 in a Worker here.");
  await playing(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openBackups(page);
  expect((await exportCard(page)).data).toBe(used.toString("base64"));
  expect(errors).toEqual([]);
});
