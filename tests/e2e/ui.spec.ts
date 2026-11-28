import { test, expect, type Page } from "./fixtures.ts";
import { startDemo } from "./play.ts";
import { mkdirSync } from "node:fs";

// Screenshots for visual review are kept outside test-results, which
// Playwright cleans on every run.
const shots = "screenshots";
mkdirSync(shots, { recursive: true });
const variant = (baseURL?: string) =>
  baseURL?.includes(":4173") ? "preview" : "dev";

async function noHorizontalScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

async function playing(page: Page) {
  // An exit snapshot from earlier in the test offers «Continuar»: start over.
  const offer = page.getByRole("button", { name: "Empezar de nuevo" });
  await expect
    .poll(
      async () =>
        (await page.getByTestId("player-phase").textContent())?.includes(
          "Jugando",
        ) || (await offer.count()) > 0,
    )
    .toBe(true);
  if (await offer.count()) await offer.click();
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await expect
    .poll(async () =>
      Number(await page.locator("canvas").getAttribute("data-frames")),
    )
    .toBeGreaterThan(10);
}

test("the start is the library and Ajustes opens controls", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeAttached();
  // No consoles to choose first (ADR-024): an empty library asks for a game.
  await expect(
    page.getByRole("button", { name: "Añade tu primer juego" }),
  ).toBeVisible();
  await expect(page.getByRole("list", { name: "Consolas" })).toHaveCount(0);
  await page.screenshot({
    path: `${shots}/${variant(baseURL)}-home-desktop.png`,
  });
  await page.getByRole("link", { name: "Ajustes" }).click();
  await expect(
    page.getByRole("heading", { name: "Ajustes", exact: true }),
  ).toBeFocused();
  await page.screenshot({
    path: `${shots}/${variant(baseURL)}-controls-desktop.png`,
    fullPage: true,
  });
});

test("keyboard drawing lights the pressed key during the test", async ({
  page,
}) => {
  await page.goto("/#controles");
  await expect(
    page.getByRole("heading", { name: "Teclado activo" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Activar prueba" }).click();
  await expect(page.getByTestId("input-status")).toContainText(
    "Prueba activa. Usa",
  );
  await page.keyboard.down("KeyL");
  await expect(page.locator(".keyboard-art .cap.lit")).toContainText("L");
  await expect(page.locator(".pad-art .face.lit")).toHaveCount(1);
  await page.keyboard.up("KeyL");
  await expect(page.locator(".keyboard-art .cap.lit")).toHaveCount(0);
});

test("a file dropped on the start opens with its console", async ({ page }) => {
  const { controlDemo } =
    await import("../../packages/fixtures/src/control-demo.ts");
  await page.goto("/");
  const start = page.locator("section.welcome");
  const bytes = [...controlDemo()];
  const transfer = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "soltado.nes"));
    return data;
  }, bytes);
  await start.dispatchEvent("dragover", { dataTransfer: transfer });
  await expect(start).toHaveClass(/\bdragging\b/);
  await start.dispatchEvent("drop", { dataTransfer: transfer });
  await playing(page);
  await expect(
    page.getByRole("heading", { name: "soltado.nes" }),
  ).toBeVisible();
});

test("a disc image that fits two consoles asks which one", async ({ page }) => {
  await page.goto("/");
  // 2 MB is enough: sizes up to 900 MiB may be PlayStation or PS2.
  await page.locator("input[type=file]").setInputFiles({
    name: "juego.iso",
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(2 * 1024 * 1024),
  });
  const dialog = page.getByRole("dialog", { name: "¿Para qué consola es?" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "PlayStation" }),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "PS2" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("player-phase")).toHaveCount(0);
});

test("«Añadir juego» opens the picker for any console", async ({ page }) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Añadir juego" }).click();
  expect((await chooser).isMultiple()).toBe(true);
});

test("Cargar ROM replaces the game with a single session", async ({ page }) => {
  const { controlDemo } =
    await import("../../packages/fixtures/src/control-demo.ts");
  await page.goto("/");
  await startDemo(page, "NES");
  await playing(page);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Cargar ROM" }).click();
  await (
    await chooser
  ).setFiles({
    name: "original-demo.nes",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(controlDemo()),
  });
  await expect(
    page.getByRole("heading", { name: "original-demo.nes" }),
  ).toBeVisible();
  await playing(page);
  await expect(page.locator(".player")).toHaveCount(1);
  await expect.poll(() => page.workers().length).toBe(1);
});

test("status footer reports keyboard and a connected pad", async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      id: "Synthetic controller",
      connected: true,
      mapping: "standard",
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0],
      timestamp: 0,
    };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [pad],
    });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await startDemo(page, "NES");
  await playing(page);
  await expect(page.getByTestId("keyboard-status")).toHaveText(
    "Teclado conectado",
  );
  await expect(page.getByTestId("pad-status")).toHaveText("Mando conectado");
  await page.screenshot({
    path: `${shots}/${variant(baseURL)}-player-desktop.png`,
  });
});

test("home, controls and player fit a 375px phone", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await noHorizontalScroll(page);
  await page.screenshot({
    path: `${shots}/${variant(baseURL)}-home-mobile.png`,
    fullPage: true,
  });
  await page.goto("/#controles");
  await expect(
    page.getByRole("heading", { name: "Configurar controles" }),
  ).toBeVisible();
  await noHorizontalScroll(page);
  await page.screenshot({
    path: `${shots}/${variant(baseURL)}-controls-mobile.png`,
    fullPage: true,
  });
  await page.goto("/");
  await startDemo(page, "NES");
  await playing(page);
  await noHorizontalScroll(page);
  await page.screenshot({
    path: `${shots}/${variant(baseURL)}-player-mobile.png`,
    fullPage: true,
  });
});

test("the logo returns to the start", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/#controles");
  await page.getByRole("link", { name: "Cartivo, inicio" }).click();
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeFocused();
  const url = new URL(page.url());
  expect(url.pathname + url.hash).toBe("/");
  await noHorizontalScroll(page);
});
