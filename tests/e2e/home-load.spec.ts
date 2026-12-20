import { test, expect, type Page } from "./fixtures.ts";
import { zipArchive } from "../zip-archive.ts";
import { leaveGame } from "./play.ts";

// Inicio is one place for a game (DESIGN.md): drop a ROM anywhere or click
// the load zone; the header keeps only what playing needs.

async function rom() {
  const { controlDemo } = await import(
    "../../packages/fixtures/src/control-demo.ts"
  );
  return [...controlDemo()];
}

async function running(page: Page) {
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
}

const zone = (page: Page) =>
  page.getByRole("button", { name: /Arrastra tu juego aquí/ });

test("the header keeps the logo, Juegos, Añadir juego, Ajustes and the profile", async ({
  page,
}) => {
  await page.goto("/#juegos");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(
    nav.getByRole("link", { name: "Juegos", exact: true }),
  ).toBeVisible();
  await expect(nav.getByRole("button", { name: "Añadir juego" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Ajustes" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Inicio" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Buscar" })).toHaveCount(0);
  // The logo is the way home.
  await page.getByRole("link", { name: "Cartivo, inicio" }).click();
  await expect(zone(page)).toBeVisible();
});

test("an empty Inicio is one big load zone: a click opens the file picker", async ({
  page,
}) => {
  await page.goto("/");
  await expect(zone(page)).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await zone(page).click();
  await (
    await chooser
  ).setFiles({
    name: "elegido.nes",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(await rom()),
  });
  await running(page);
});

test("a ROM dragged over Juegos lights the screen up and plays when dropped", async ({
  page,
}) => {
  await page.goto("/#juegos");
  const bytes = await rom();
  const transfer = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "soltado.nes"));
    return data;
  }, bytes);
  await page.dispatchEvent("body", "dragover", { dataTransfer: transfer });
  await expect(page.getByText("Suelta para jugar")).toBeVisible();
  await page.dispatchEvent("body", "drop", { dataTransfer: transfer });
  await running(page);
});

test("the load zone says whether a pad is ready", async ({ page }) => {
  await page.goto("/");
  const status = page
    .getByRole("region", { name: "Cargar un juego" })
    .getByRole("status");
  await expect(status).toContainText("Pulsa un botón del mando");
  await page.evaluate(() => {
    const pad = {
      id: "Xbox Wireless Controller (STANDARD GAMEPAD)",
      index: 0,
      connected: true,
      buttons: [],
      axes: [],
      mapping: "standard",
    };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    window.dispatchEvent(
      Object.assign(new Event("gamepadconnected"), { gamepad: pad }),
    );
  });
  await expect(status).toContainText("Mando conectado");
});

test("with games, Inicio has no load zone: «Añadir juego» stays in the header", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "webkit",
    "OPFS is unavailable in Playwright's WebKit.",
  );
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "mi-juego.nes",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(await rom()),
  });
  await running(page);
  await leaveGame(page);
  await expect(
    page.getByRole("region", { name: "Último juego" }),
  ).toBeVisible();
  await expect(zone(page)).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Principal" }).getByRole("button", {
      name: "Añadir juego",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Añadir un juego de/ }),
  ).toHaveCount(0);
});

test("a .zip with several games asks which one, from any page", async ({
  page,
}) => {
  const bytes = new Uint8Array(await rom());
  await page.goto("/#juegos");
  await page.locator("input[type=file]").setInputFiles({
    name: "juegos.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipArchive([
        { name: "leeme.txt", bytes: new Uint8Array(20) },
        { name: "uno.nes", bytes },
        { name: "dos.nes", bytes },
      ]),
    ),
  });
  const dialog = page.getByRole("dialog", { name: "¿Cuál quieres jugar?" });
  await dialog.getByRole("button", { name: /dos\.nes/ }).click();
  await running(page);
  await expect(page.getByRole("heading", { name: "dos.nes" })).toBeVisible();
});

test("files that cannot be opened say why on the page they were opened", async ({
  page,
}) => {
  await page.goto("/#juegos");
  await page.locator("input[type=file]").setInputFiles({
    name: "juego.7z",
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(64),
  });
  await expect(page.getByRole("alert")).toContainText("Descomprime");
});

test("a device too slow for the game: one notice, and the game goes on", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "lento.nes",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(await rom()),
  });
  await running(page);
  for (let i = 0; i < 8; i++) {
    await page.evaluate(() => {
      const until = performance.now() + 400;
      while (performance.now() < until);
    });
    await page.waitForTimeout(60);
  }
  await expect(
    page.getByRole("status").filter({ hasText: "más lento de lo normal" }),
  ).toBeVisible();
  await running(page);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test.describe("on a touch screen", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("the zone says «toca», since there is nothing to drag from", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "firefox", "Firefox has no isMobile emulation.");
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Toca para elegir tu juego" }),
    ).toBeVisible();
  });
});
