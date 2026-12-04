// Shared steps for E2E specs: open a game, wait until it really runs, and
// inject a fault into the emulator Worker. Older specs keep their own copies
// for now; new specs use these.
import { expect, type Page } from "./fixtures.ts";
import { availableSystems } from "../../packages/runtime/src/systems.ts";

export const frames = async (page: Page) =>
  Number(await page.locator("canvas").getAttribute("data-frames"));

/**
 * Waits for «Jugando» (starting over if a continue offer appears) and frames.
 * Loading a multi-file disc game under Vite dev in WebKit takes several
 * seconds, so the first wait gets more than the default 5 s.
 */
export async function playing(page: Page, minFrames = 10) {
  const offer = page.getByRole("button", { name: "Empezar de nuevo" });
  await expect
    .poll(
      async () =>
        (await page.getByTestId("player-phase").textContent())?.includes(
          "Jugando",
        ) || (await offer.count()) > 0,
      { timeout: 15000 },
    )
    .toBe(true);
  if (await offer.count()) await offer.click();
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await expect
    .poll(() => frames(page), { timeout: 20000 })
    .toBeGreaterThan(minFrames);
}

/**
 * Starts a console's original demo (its name in systems.ts, e.g. "Game
 * Boy") through the hidden `#demo/<id>` entry: the demos are not on the
 * start screen (ADR-024).
 */
export async function startDemo(page: Page, console: string) {
  const id = availableSystems().find((s) => s.name === console)?.id;
  if (!id) throw Error(`Consola desconocida: ${console}`);
  // From the start screen, once a game just left has really closed (the
  // entry is ignored while one is open), as a real launch would be.
  await expect(
    page.getByRole("heading", { name: "Inicio", exact: true }),
  ).toBeAttached();
  await page.evaluate((id) => {
    location.hash = `#demo/${id}`;
  }, id);
}

const pauseDialog = (page: Page) =>
  page.getByRole("dialog", { name: "En pausa" });

/** Pauses a running game (Esc) and waits for the pause menu (ADR-024). */
export async function pauseGame(page: Page) {
  const phase = page.getByTestId("player-phase");
  await expect(phase).not.toHaveText("");
  // A quick save or a load may resume the game right after the key: retry.
  await expect(async () => {
    if ((await phase.textContent())?.includes("Jugando"))
      await page.keyboard.press("Escape");
    await expect(pauseDialog(page)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10000 });
}

/**
 * Leaves the game as a player would: from the continue offer, or from the
 * pause menu's «Salir» (which saves first when the browser can).
 */
export async function leaveGame(page: Page) {
  const offer = page.getByRole("dialog", {
    name: "Continuar donde lo dejaste",
  });
  if (await offer.isVisible())
    return offer.getByRole("button", { name: "Salir", exact: true }).click();
  await pauseGame(page);
  await pauseDialog(page)
    .getByRole("button", { name: /^(Guardar y salir|Salir)$/ })
    .click();
}

/** The pause menu's «Cargar partida» (or the offer's «Partidas»). */
export async function openSaves(page: Page) {
  const offer = page.getByRole("dialog", {
    name: "Continuar donde lo dejaste",
  });
  if (await offer.isVisible())
    return offer.getByRole("button", { name: "Partidas", exact: true }).click();
  await pauseGame(page);
  await pauseDialog(page)
    .getByRole("button", { name: "Cargar partida" })
    .click();
}

/** The pause menu's «Opciones». */
export async function openOptions(page: Page) {
  await pauseGame(page);
  await pauseDialog(page).getByRole("button", { name: "Opciones" }).click();
}

/** «Copias de partida» (battery RAM), inside Opciones. */
export async function openBackups(page: Page) {
  await openOptions(page);
  await page.getByText("Copias de partida", { exact: true }).click();
}

/** startDemo, then waits until it really runs. */
export async function playDemo(page: Page, console: string, minFrames = 10) {
  await startDemo(page, console);
  await playing(page, minFrames);
}

/** Opens Cartivo's own NES fixture as a local file named `name`. */
export async function openNesFile(page: Page, name = "juego.nes") {
  const { controlDemo } = await import(
    "../../packages/fixtures/src/control-demo.ts"
  );
  await page.locator("input[type=file]").setInputFiles({
    name,
    mimeType: "application/octet-stream",
    buffer: Buffer.from(controlDemo()),
  });
}

/**
 * Runs `code` at the top of the emulator Worker before its own code, to
 * break an API there (the page's addInitScript does not reach Workers).
 * The spec must block service workers so the request reaches the network.
 */
export async function patchWorker(page: Page, code: string) {
  await page.context().route(/emulator\.worker/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `${code}\n${await response.text()}`,
    });
  });
}
