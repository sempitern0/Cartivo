import { test, expect, type Page } from "./fixtures.ts";
import { startDemo } from "./play.ts";
import { mkdirSync } from "node:fs";
import { availableSystems } from "../../packages/runtime/src/systems.ts";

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
    page.getByRole("button", { name: /Arrastra tu juego aquí/ }),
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

test("Acerca de: consoles, privacy and licences from the header", async ({
  page,
  baseURL,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Acerca de" }).click();
  await expect(page).toHaveURL(/#acerca$/);
  await expect(
    page.getByRole("heading", { name: "Acerca de", exact: true }),
  ).toBeFocused();
  const consoles = page.getByRole("list", { name: "Consolas compatibles" });
  await expect(consoles.getByRole("listitem")).toHaveCount(
    availableSystems().length,
  );
  await expect(
    consoles.getByRole("listitem").filter({ hasText: "Nintendo 64" }),
  ).toContainText("En pruebas");
  const cores = page.getByRole("list", { name: "Núcleos de emulación" });
  await expect(
    cores.getByRole("listitem").filter({ hasText: "Genesis Plus GX" }),
  ).toContainText("Master System, Game Gear, Mega Drive");
  // Licence texts are served by the build, also under a sub-path.
  const license = cores.getByRole("link", { name: "Licencia SameBoy" });
  const response = await page.request.get(
    new URL((await license.getAttribute("href"))!, page.url()).href,
  );
  expect(response.ok()).toBe(true);
  await expect(
    page.getByRole("link", { name: "PolyForm Noncommercial 1.0.0" }),
  ).toBeVisible();
  await noHorizontalScroll(page);
  await page.screenshot({
    path: `${shots}/${variant(baseURL)}-about-desktop.png`,
    fullPage: true,
  });
  await page.getByRole("link", { name: "Volver al inicio" }).click();
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeFocused();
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
  const { controlDemo } = await import(
    "../../packages/fixtures/src/control-demo.ts"
  );
  await page.goto("/");
  const start = page.locator("section.welcome");
  const bytes = [...controlDemo()];
  const transfer = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "soltado.nes"));
    return data;
  }, bytes);
  await start.dispatchEvent("dragover", { dataTransfer: transfer });
  await expect(page.getByText("Suelta para jugar")).toBeVisible();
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

test("playing shows only the game; the pad's pause hint at the start", async ({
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
  await expect(page.locator("header")).toBeHidden();
  await expect(page.getByText("para pausar")).toBeVisible();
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

test("Ajustes uses the same switches and option groups as the pause", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/#ajustes/pantalla");
  const panel = page.locator("#pantalla");
  // Option groups without the browser's default fieldset frame.
  const frame = await panel
    .locator("fieldset")
    .first()
    .evaluate((el) => getComputedStyle(el).borderTopWidth);
  expect(frame).toBe("0px");
  // Each option's explanation sits under its name, not beside it.
  const smoothing = panel.getByRole("switch", { name: /Suavizado/ });
  const [name, hint] = await smoothing
    .locator("xpath=..")
    .locator(".name, .hint")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect(hint).toBeGreaterThan(name + 8);
  // On/off settings are switches, everywhere.
  await expect(
    panel.getByRole("switch", { name: /Mantener la pantalla encendida/ }),
  ).toBeChecked();
  await page.goto("/#ajustes/sonido");
  await expect(
    page.getByRole("switch", { name: "Sonidos de la interfaz" }),
  ).toBeChecked();
});

test("on a phone the header keeps its tools on one row, under the logo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.keyboard.press("Enter"); // ¿Quién juega? → the last player
  const header = page.locator("main > header");
  const tops = await header
    .locator("nav > a, nav > button")
    .evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().top)),
    );
  expect(new Set(tops).size).toBe(1);
  expect((await header.boundingBox())!.height).toBeLessThan(120);
  // «Añadir juego» keeps its name for the pointer and screen readers.
  await expect(
    page.getByRole("button", { name: "Añadir juego" }),
  ).toBeVisible();
});

test("Ajustes: the title lines up with its tabs", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/#ajustes/pantalla");
  const back = await page
    .getByRole("link", { name: "Volver al inicio" })
    .boundingBox();
  const tabs = await page.getByRole("tab", { name: "Pantalla" }).boundingBox();
  expect(Math.abs(back!.x - tabs!.x)).toBeLessThan(2);
});
