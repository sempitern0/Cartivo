import { test, expect, type Page } from "./fixtures.ts";
import {
  openBackups,
  openOptions,
  openSaves,
  playDemo,
  playing,
} from "./play.ts";

// PlayStation runs PCSX-ReARMed with its HLE BIOS (ADR-015) and Cartivo's
// own PS-EXE fixture, which reaches the core through the disc VFS. The
// core widens 15-bit colour: full intensity is 255.

/** True when the canvas shows a pixel of this colour. */
const shows = (page: Page, rgb: readonly number[]) =>
  page.locator("canvas").evaluate((canvas: HTMLCanvasElement, [r, g, b]) => {
    const { data } = canvas
      .getContext("2d")!
      .getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < data.length; i += 4)
      if (data[i] === r && data[i + 1] === g && data[i + 2] === b) return true;
    return false;
  }, rgb);

async function demoExe() {
  const { ps1ControlDemo } = await import(
    "../../packages/fixtures/src/ps1-control-demo.ts"
  );
  return Buffer.from(ps1ControlDemo());
}

test("PlayStation demo: the HLE BIOS boots it and the pad recolours it", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await playDemo(page, "PlayStation", 30);
  const canvas = page.locator("canvas");
  // The demo's own mode, 320 × 240, not stretched to a fixed frame.
  await expect(canvas).toHaveAttribute("data-source-width", "320");
  await expect(canvas).toHaveAttribute("data-source-height", "240");
  await expect.poll(() => shows(page, [255, 255, 255])).toBe(true);
  // Cross = K (B position), Circle = L (A position), Start = Enter.
  for (const [key, rgb] of [
    ["KeyK", [255, 0, 0]],
    ["KeyL", [0, 255, 0]],
    ["Enter", [255, 255, 0]],
  ] as const) {
    await page.keyboard.down(key);
    await expect.poll(() => shows(page, rgb)).toBe(true);
    await page.keyboard.up(key);
  }
  // Memory card 1 is saved like battery RAM.
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openBackups(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const chunks: Buffer[] = [];
  for await (const chunk of (await (await download).createReadStream())!)
    chunks.push(Buffer.from(chunk));
  const backup = JSON.parse(Buffer.concat(chunks).toString()) as {
    format: string;
    bytes: number[];
  };
  expect(backup.format).toBe("cartivo-ps1-sram-v1");
  expect(backup.bytes).toHaveLength(128 * 1024);
  expect(errors).toEqual([]);
});

test("PlayStation quick-saves with F5 and loads with F9", async ({ page }) => {
  await page.goto("/");
  await playDemo(page, "PlayStation");
  await page.keyboard.press("F5");
  await expect(page.getByTestId("toast")).toContainText("ranura 1");
  await page.keyboard.press("F9");
  await expect(page.getByTestId("toast")).toContainText("Partida cargada");
  await openSaves(page);
  await expect(page.locator('[data-slot="1"]')).toContainText("PCSX-ReARMed");
});

test("files opened together: the program boots with an unrelated file", async ({
  page,
}) => {
  await page.goto("/");
  const exe = await demoExe();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Añadir juego" }).click();
  await (
    await chooser
  ).setFiles([
    { name: "LEEME.txt", mimeType: "text/plain", buffer: Buffer.from("x") },
    {
      name: "original-demo.exe",
      mimeType: "application/octet-stream",
      buffer: exe,
    },
  ]);
  await playing(page, 30);
  await expect(
    page.getByRole("heading", { name: "original-demo.exe" }),
  ).toBeVisible();
  await expect.poll(() => shows(page, [255, 255, 255])).toBe(true);
});

test("a .cue opened alone asks for its tracks, then the disc boots", async ({
  page,
}) => {
  const { ps1DiscDemo } = await import(
    "../../packages/fixtures/src/ps1-disc-demo.ts"
  );
  const { cue, bin } = ps1DiscDemo();
  await page.goto("/");
  let chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Añadir juego" }).click();
  await (
    await chooser
  ).setFiles({
    name: "Cartivo Demo.cue",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(cue),
  });
  const alert = page.getByRole("dialog", {
    name: "Faltan archivos de «Cartivo Demo.cue»",
  });
  await expect(alert).toContainText("Cartivo Demo (Track 1).bin");
  const choose = alert.getByRole("button", { name: "Elegir archivos" });
  await expect(choose).toBeFocused();
  chooser = page.waitForEvent("filechooser");
  await choose.click();
  await (
    await chooser
  ).setFiles({
    name: "Cartivo Demo (Track 1).bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(bin),
  });
  await playing(page, 30);
  await expect(
    page.getByRole("heading", { name: "Cartivo Demo.cue" }),
  ).toBeVisible();
  await expect.poll(() => shows(page, [255, 255, 255])).toBe(true);
});

test("Controles names the PlayStation buttons", async ({ page }) => {
  await page.goto("/#controles");
  const guide = page.getByRole("region", { name: "Botones de cada consola" });
  await expect(
    guide
      .getByRole("list", { name: "Botones de PlayStation" })
      .getByRole("listitem"),
  ).toHaveText([
    "Cruz en B",
    "Círculo en A",
    "Cuadrado en Y",
    "Triángulo en X",
    "L1 en L",
    "R1 en R",
  ]);
  await expect(
    guide.getByText(
      "L2 y R2 solo los usan Nintendo DS, PlayStation, N64 y PS2.",
    ),
  ).toBeVisible();
});

test("an .m3u game: disc 1 boots, the tray swaps to disc 2 and a reset boots it", async ({
  page,
}) => {
  const { ps1TwoDiscDemo } = await import(
    "../../packages/fixtures/src/ps1-disc-demo.ts"
  );
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Añadir juego" }).click();
  await (
    await chooser
  ).setFiles(
    ps1TwoDiscDemo().map(({ name, bytes }) => ({
      name,
      mimeType: "application/octet-stream",
      buffer: Buffer.from(bytes),
    })),
  );
  await playing(page, 30);
  await expect(
    page.getByRole("heading", { name: "Cartivo Demo.m3u" }),
  ).toBeVisible();
  await expect.poll(() => shows(page, [33, 33, 99])).toBe(true); // disc 1
  await page.keyboard.press("F5"); // a Partida on disc 1
  await expect(page.getByTestId("toast")).toContainText("ranura 1");
  // The tray lives in the pause's Opciones (ADR-024).
  const disc = (n: number) =>
    page.getByRole("button", { name: new RegExp(`^Disco ${n}`) });
  const inTray = async (n: number) => {
    await openOptions(page);
    await expect(disc(n)).toHaveAttribute("aria-pressed", "true");
  };
  const backToGame = async () => {
    await page.keyboard.press("Escape"); // Opciones → menu
    await page.getByRole("button", { name: "Reanudar juego" }).click();
    await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  };
  const swapToDisc2 = async () => {
    await inTray(1);
    await disc(2).click();
    await expect(page.getByTestId("toast")).toContainText("Disco 2 puesto");
    await expect(disc(2)).toHaveAttribute("aria-pressed", "true");
    await backToGame();
  };
  await swapToDisc2();
  // Loading the Partida saved on disc 1 puts disc 1 back, and the tray says so.
  await page.keyboard.press("F9");
  await expect(page.getByTestId("toast")).toContainText("Partida cargada");
  await inTray(1);
  await backToGame();
  await swapToDisc2();
  // A reset keeps the disc in the tray: disc 2 boots, dark green.
  await openOptions(page);
  await page.getByRole("button", { name: "Reiniciar consola" }).click();
  await expect.poll(() => shows(page, [33, 99, 33])).toBe(true);
});

test("a .chd disc image boots", async ({ page }) => {
  const { ps1DiscChd } = await import(
    "../../packages/fixtures/src/ps1-disc-demo.ts"
  );
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Añadir juego" }).click();
  await (
    await chooser
  ).setFiles({
    name: "Cartivo Demo.chd",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(ps1DiscChd()),
  });
  // A small .chd may be PlayStation or PS2: the player picks.
  await page
    .getByRole("dialog", { name: "¿Para qué consola es?" })
    .getByRole("button", { name: "PlayStation" })
    .click();
  await playing(page, 30);
  await expect.poll(() => shows(page, [33, 33, 99])).toBe(true);
});

test("×2 internal resolution: on from the pause, remembered for the next game", async ({
  page,
}) => {
  await page.goto("/");
  await playDemo(page, "PlayStation", 30);
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-source-width", "320");
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openOptions(page);
  const sharp = page.getByRole("switch", { name: /Resolución interna ×2/ });
  await expect(sharp).not.toBeChecked();
  await expect(
    page.getByRole("switch", { name: /Tramado original/ }),
  ).toBeChecked();
  await sharp.check();
  await page.keyboard.press("Escape"); // Opciones → menu
  await page.getByRole("button", { name: "Reanudar juego" }).click();
  await expect(canvas).toHaveAttribute("data-source-width", "640");
  await expect(canvas).toHaveAttribute("data-source-height", "480");
  await expect.poll(() => shows(page, [255, 255, 255])).toBe(true);
  // The next game opens with it from its first frame.
  await page.goto("/");
  await playDemo(page, "PlayStation", 30);
  await expect(canvas).toHaveAttribute("data-source-width", "640");
});
