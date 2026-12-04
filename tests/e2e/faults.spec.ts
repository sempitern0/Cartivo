import { test, expect, startAs } from "./fixtures.ts";
import {
  frames,
  leaveGame,
  openNesFile,
  patchWorker,
  playDemo,
} from "./play.ts";

// Controlled faults in a real browser (H1-QA): each one is injected on
// purpose, never left to timing or luck. Requests must reach the network
// so they can be rewritten, hence no service worker here.
test.use({ serviceWorkers: "block" });

test("a core served with the wrong MIME type still starts", async ({
  page,
}) => {
  await page.context().route(/sameboy[^/]*\.wasm/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), "content-type": "text/plain" },
    });
  });
  await page.goto("/");
  await playDemo(page, "Game Boy", 30);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("no space to remember a game: it keeps playing and says why", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "webkit",
    "OPFS is unavailable in Playwright's ephemeral WebKit profile.",
  );
  // The Worker's OPFS writes fail as if the disk were full.
  const full = `for (const proto of [globalThis.FileSystemSyncAccessHandle?.prototype, globalThis.FileSystemWritableFileStream?.prototype]) if (proto) proto.write = () => { throw new DOMException("full", "QuotaExceededError"); };\n`;
  await patchWorker(page, full);
  await page.goto("/");
  await openNesFile(page);
  // Opened files are remembered on load; the copy does not fit.
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await expect(page.getByRole("alert")).toContainText(
    "No hay espacio para recordar este juego",
  );
  const before = await frames(page);
  await expect.poll(() => frames(page)).toBeGreaterThan(before + 30);
  // Nothing half-written reaches the library.
  await leaveGame(page);
  await expect(
    page.getByRole("heading", { name: "Inicio", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Último juego" })).toHaveCount(
    0,
  );
});

test("closing the tab mid-game leaves a save that reopens cleanly", async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await startAs(context);
  const first = await context.newPage();
  await first.goto("/");
  await playDemo(first, "Game Boy", 30);
  // The fixture counts A presses in battery RAM; then the tab just closes:
  // no Salir, no pause, a background commit possibly in flight.
  for (let i = 0; i < 3; i++) {
    await first.keyboard.down("KeyL");
    await first.waitForTimeout(120);
    await first.keyboard.up("KeyL");
  }
  await first.waitForTimeout(150);
  await first.close();

  const second = await context.newPage();
  const errors: string[] = [];
  second.on("pageerror", (e) => errors.push(e.message));
  await second.goto("/");
  await playDemo(second, "Game Boy", 30);
  // Either the last confirmed generation or the one before: never damaged.
  await expect(second.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
  await context.close();
});

test("a failed exit snapshot keeps the session open and can be retried", async ({
  page,
}) => {
  await patchWorker(
    page,
    `
    const originalPut = IDBObjectStore.prototype.put;
    let failAuto = true;
    IDBObjectStore.prototype.put = function(value, ...args) {
      if (this.name === "states" && value.slot === "auto" && failAuto) {
        failAuto = false;
        throw new DOMException("full", "QuotaExceededError");
      }
      return originalPut.call(this, value, ...args);
    };
  `,
  );
  await page.goto("/");
  await playDemo(page, "NES");
  await leaveGame(page);
  await expect(page.getByRole("alert")).toContainText(
    "No se pudo guardar la partida al salir",
  );
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  await expect.poll(() => page.workers().length).toBe(1);
  await leaveGame(page);
  await expect(
    page.getByRole("heading", { name: "Inicio", exact: true }),
  ).toBeVisible();
  await expect.poll(() => page.workers().length).toBe(0);
});

test("a game that cannot start offers only Opciones and Salir, not Controles", async ({
  page,
}) => {
  await page.context().route(/sameboy[^/]*\.wasm/, (route) => route.abort());
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Inicio", exact: true }),
  ).toBeAttached();
  await page.evaluate(() => {
    location.hash = "#demo/gb";
  });
  const menu = page.getByRole("dialog", { name: "En pausa" });
  await expect(menu).toContainText("Detenido");
  await expect(menu.getByRole("button", { name: "Opciones" })).toBeVisible();
  await expect(
    menu.getByRole("button", { name: "Controles", exact: true }),
  ).toHaveCount(0);
});
