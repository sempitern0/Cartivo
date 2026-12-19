import { test, expect, type Page } from "./fixtures.ts";
import { openOptions, playDemo, playing } from "./play.ts";

// Nintendo DS runs melonDS (ADR-028) with Cartivo's own fixture: the top
// screen is dark blue (A red), the bottom one grey, and while it is touched
// its red is x / 8 and its green y / 8.
const canvas = (page: Page) => page.locator("canvas");

/** The colour at a point of the picture, given in 0…1 of its size. */
const colour = (page: Page, x: number, y: number) =>
  canvas(page).evaluate(
    (c: HTMLCanvasElement, [x, y]) => [
      ...c
        .getContext("2d")!
        .getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1)
        .data.slice(0, 3),
    ],
    [x, y],
  );

async function at(page: Page, x: number, y: number) {
  const box = (await canvas(page).boundingBox())!;
  return [box.x + x * box.width, box.y + y * box.height] as const;
}

async function choose(page: Page, layout: string) {
  await openOptions(page);
  await page.getByRole("radio", { name: new RegExp(`^${layout}`) }).check();
  await page.getByRole("button", { name: "Cerrar opciones" }).click();
  await page.getByRole("button", { name: "Reanudar juego" }).click();
  await playing(page);
}

test("the DS demo shows both screens and feels the mouse as a stylus", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await playDemo(page, "Nintendo DS", 30);
  await expect(canvas(page)).toHaveAttribute("data-source-width", "256");
  await expect(canvas(page)).toHaveAttribute("data-source-height", "384");
  const idle = await colour(page, 0.5, 0.75);
  expect(new Set(idle).size).toBe(1);

  await page.mouse.move(...(await at(page, 0.75, 0.9)));
  await page.mouse.down();
  await expect
    .poll(async () => (await colour(page, 0.5, 0.75))[0])
    .toBeGreaterThan(170);
  await page.mouse.up();
  await expect.poll(() => colour(page, 0.5, 0.75)).toEqual(idle);
  // The top screen is not a touch screen.
  await page.mouse.move(...(await at(page, 0.75, 0.2)));
  await page.mouse.down();
  await page.waitForTimeout(200);
  expect(await colour(page, 0.5, 0.75)).toEqual(idle);
  await page.mouse.up();

  await page.keyboard.down("KeyL");
  await expect
    .poll(async () => (await colour(page, 0.5, 0.25))[0])
    .toBeGreaterThan(240);
  await page.keyboard.up("KeyL");
  expect(errors).toEqual([]);
});

test("the two screens side by side, or one large that can be swapped", async ({
  page,
}) => {
  await page.goto("/");
  await playDemo(page, "Nintendo DS", 30);
  const top = await colour(page, 0.5, 0.25);
  const bottom = await colour(page, 0.5, 0.75);
  await choose(page, "Lado a lado");
  await expect(canvas(page)).toHaveAttribute("data-source-width", "512");
  await expect.poll(() => colour(page, 0.25, 0.5)).toEqual(top);
  expect(await colour(page, 0.75, 0.5)).toEqual(bottom);

  await choose(page, "Una grande");
  await expect(canvas(page)).toHaveAttribute("data-source-width", "768");
  await expect.poll(() => colour(page, 0.3, 0.2)).toEqual(top);
  await page.mouse.move(...(await at(page, 0.3, 0.3)));
  await page.getByRole("button", { name: "Cambiar pantallas" }).click();
  await expect.poll(() => colour(page, 0.3, 0.2)).toEqual(bottom);
  // Back with the keyboard: the keys are still the game's.
  await page.keyboard.down("KeyY");
  await expect.poll(() => colour(page, 0.3, 0.2)).toEqual(top);
  await page.keyboard.up("KeyY");
});

test("an encrypted DS cartridge is refused with the reason", async ({
  page,
}) => {
  const { ndsControlDemo } = await import(
    "../../packages/fixtures/src/nds-control-demo.ts"
  );
  const { ndsHeaderChecksum } = await import(
    "../../packages/adapters/src/nds-header.ts"
  );
  const rom = ndsControlDemo();
  const view = new DataView(rom.buffer);
  view.setUint32(0x20, 0x4000, true);
  view.setUint32(0x4000, 0x12345678, true);
  view.setUint16(0x15e, ndsHeaderChecksum(rom), true);
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "cifrado.nds",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(rom),
  });
  await expect(page.getByRole("alert")).toContainText("cifrada");
});
