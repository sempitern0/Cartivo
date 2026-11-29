import { crc32 } from "node:zlib";
import { test, expect, type Page } from "./fixtures.ts";
import { leaveGame, openNesFile, playing } from "./play.ts";

// Recognition and covers (ADR-025): the game index and libretro-thumbnails
// are stood in for, so nothing reaches the real servers. The connection is
// what navigator.onLine says; tests switch it from the page.

// The index is fetched from the app's origin: keep the SW out of the way.
test.use({ serviceWorkers: "block" });
test.skip(
  ({ browserName }) => browserName === "webkit",
  "OPFS is unavailable in Playwright's ephemeral WebKit profile.",
);

const NAME = "Cartivo Demo (World)";
const referers: string[] = [];
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

async function standIn(page: Page, answer: (url: string) => number | "abort") {
  const { controlDemo } = await import(
    "../../packages/fixtures/src/control-demo.ts"
  );
  const prg = controlDemo().subarray(16);
  const key = `${crc32(prg).toString(16).padStart(8, "0")}:${prg.length}`;
  await page.route("**/game-index/nes.json", (route) =>
    route.fulfill({
      json: {
        version: 1,
        system: "nes",
        source: "test",
        games: [{ name: NAME, region: "World", developer: "Cartivo" }],
        crc: { [key]: 0 },
        serial: {},
      },
    }),
  );
  const requests: string[] = [];
  referers.length = 0;
  await page.route("https://raw.githubusercontent.com/**", async (route) => {
    requests.push(decodeURIComponent(route.request().url()));
    const referer = (await route.request().allHeaders())["referer"];
    if (referer) referers.push(referer);
    const status = answer(route.request().url());
    if (status === "abort") return route.abort();
    const headers = { "access-control-allow-origin": "*" };
    return status === 200
      ? route.fulfill({ status, body: PNG, contentType: "image/png", headers })
      : route.fulfill({ status, headers });
  });
  // navigator.onLine follows window.cartivoOnline (default: online).
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "onLine", {
      get: () =>
        (window as unknown as { cartivoOnline?: boolean }).cartivoOnline ??
        true,
    });
  });
  return requests;
}

/** What the shared catalogue says about the one remembered game. */
const info = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve) => {
        const open = indexedDB.open("cartivo-catalogue");
        open.onsuccess = () => {
          const all = open.result
            .transaction("games")
            .objectStore("games")
            .getAll();
          all.onsuccess = () => resolve(all.result[0]?.info);
          all.onerror = () => resolve(undefined);
        };
        open.onerror = () => resolve(undefined);
      }),
  ) as Promise<
    | { status: string; name?: string; art: Record<string, { state: string }> }
    | undefined
  >;

async function addAndLeave(page: Page) {
  await page.goto("/");
  await openNesFile(page);
  await playing(page);
  await leaveGame(page);
  await expect(
    page.getByRole("heading", { name: "Inicio", exact: true }),
  ).toBeVisible();
}

test("a recognised game fetches its three images by official name", async ({
  page,
}) => {
  const requests = await standIn(page, () => 200);
  await addAndLeave(page);
  await expect.poll(() => requests.length).toBe(3);
  // Only the system and the official name leave the device: no Referer.
  expect(referers).toEqual([]);
  for (const folder of ["Named_Boxarts", "Named_Titles", "Named_Snaps"])
    expect(requests).toContain(
      `https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Nintendo_Entertainment_System/master/${folder}/${NAME}.png`,
    );
  await expect
    .poll(async () => (await info(page))?.art.boxart?.state)
    .toBe("ok");
  expect((await info(page))?.name).toBe(NAME);
});

test("offline nothing is requested; back online, each image once", async ({
  page,
}) => {
  const requests = await standIn(page, () => 200);
  await page.addInitScript(() => {
    (window as unknown as { cartivoOnline?: boolean }).cartivoOnline = false;
  });
  await addAndLeave(page);
  await expect
    .poll(async () => (await info(page))?.art.boxart?.state)
    .toBe("offline");
  expect(requests).toEqual([]);
  await page.evaluate(() => {
    (window as unknown as { cartivoOnline?: boolean }).cartivoOnline = true;
    window.dispatchEvent(new Event("online"));
  });
  await expect.poll(() => requests.length).toBe(3);
  await page.waitForTimeout(500);
  expect(requests.length).toBe(3);
});

test("a server that fails is recorded for a later retry", async ({ page }) => {
  await standIn(page, () => "abort");
  await addAndLeave(page);
  await expect
    .poll(async () => (await info(page))?.art.title?.state)
    .toBe("server");
});

test("with «Descargar carátulas» off the game is recognised and nothing is asked", async ({
  page,
}) => {
  const requests = await standIn(page, () => 200);
  await page.addInitScript(() => localStorage.setItem("cartivo:art:v1", "off"));
  await addAndLeave(page);
  await expect.poll(async () => (await info(page))?.status).toBe("recognized");
  await page.waitForTimeout(500);
  expect(requests).toEqual([]);
  await page.goto("/#ajustes/almacenamiento");
  await expect(
    page.getByRole("checkbox", { name: "Descargar carátulas" }),
  ).not.toBeChecked();
});

const TITLE = "Cartivo Demo";
const details = (page: Page) => page.getByRole("dialog", { name: TITLE });

test("the cover shows on the tile and the details tell everything about the game", async ({
  page,
}) => {
  await standIn(page, () => 200);
  await addAndLeave(page);
  // Said once, when the game is recognised.
  await expect(
    page.getByRole("status").filter({ hasText: `Reconocido: ${TITLE}` }),
  ).toBeVisible();
  // Recognised: the official title replaces the file name.
  await expect(
    page.getByRole("heading", { name: TITLE, exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-launch^="nes-"] img.cover')).toBeVisible();
  await page.getByRole("button", { name: `Información de ${TITLE}` }).click();
  await expect(details(page)).toContainText("NES · World");
  await expect(details(page)).toContainText("Desarrolladora");
  await expect(details(page)).toContainText("Por la suma CRC32");
  await expect(details(page)).toContainText("Archivo: juego.nes.");
  await expect(details(page)).toContainText("libretro-thumbnails");
  await expect(
    details(page).getByRole("img", { name: `Carátula de ${TITLE}` }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(details(page)).toBeHidden();
});

test("a failed download says why in the details, and «Reintentar» tries again", async ({
  page,
}) => {
  let fail = true;
  const requests = await standIn(page, () => (fail ? "abort" : 200));
  await addAndLeave(page);
  await expect(
    page
      .getByText("El servidor de carátulas no responde. Se reintentará.")
      .first(),
  ).toBeVisible();
  await page.getByRole("button", { name: `Información de ${TITLE}` }).click();
  await expect(details(page)).toContainText(
    "El servidor de carátulas no responde. Se reintentará.",
  );
  const before = requests.length;
  fail = false;
  await details(page).getByRole("button", { name: "Reintentar" }).click();
  await expect.poll(() => requests.length).toBeGreaterThan(before);
  await expect(
    details(page).getByRole("img", { name: `Carátula de ${TITLE}` }),
  ).toBeVisible();
});

test("offline, one notice for the visit says covers will come later", async ({
  page,
}) => {
  await standIn(page, () => 200);
  await page.addInitScript(() => {
    (window as unknown as { cartivoOnline?: boolean }).cartivoOnline = false;
  });
  await addAndLeave(page);
  await expect(
    page.getByText("Sin conexión: las carátulas se descargarán cuando vuelva."),
  ).toHaveCount(1);
});

test("removing a game removes its images and leaves no errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await standIn(page, () => 200);
  await addAndLeave(page);
  await expect(page.locator('[data-launch^="nes-"] img.cover')).toBeVisible();
  await page.getByRole("link", { name: "Juegos", exact: true }).click();
  await page.getByRole("button", { name: `Opciones de ${TITLE}` }).click();
  await page
    .getByRole("menuitem", { name: "Eliminar del dispositivo" })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: /^Eliminar / })
    .click();
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const root = await navigator.storage.getDirectory();
        try {
          const art = await root.getDirectoryHandle("art");
          let n = 0;
          for await (const _ of art as unknown as AsyncIterable<unknown>) n++;
          return n;
        } catch {
          return 0;
        }
      }),
    )
    .toBe(0);
  expect(errors).toEqual([]);
});

test("a recognition Worker that fails to load does not stop the next try", async ({
  page,
}) => {
  const requests = await standIn(page, () => 200);
  // The first Worker script fails (an old chunk after an update, say).
  let broken = true;
  await page.context().route(/recognizer\.worker/, async (route) => {
    if (broken) {
      broken = false;
      return route.fulfill({ status: 500, body: "" });
    }
    return route.fallback();
  });
  await addAndLeave(page);
  // Opening and leaving again refreshes the library, which tries again.
  await page
    .getByRole("button", { name: /^(Continuar|Jugar) / })
    .first()
    .click();
  await playing(page);
  await leaveGame(page);
  await expect.poll(async () => (await info(page))?.status).toBe("recognized");
  await expect.poll(() => requests.length).toBe(3);
});
