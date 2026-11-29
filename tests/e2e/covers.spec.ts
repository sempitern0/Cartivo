import { crc32 } from "node:zlib";
import { test, expect, type Page } from "./fixtures.ts";
import { leaveGame, openNesFile, playing } from "./play.ts";

// Recognition and covers (ADR-025): the game index and libretro-thumbnails
// are stood in for, so nothing reaches the real servers. The connection is
// what navigator.onLine says; tests switch it from the page.

// The index is fetched from the app's origin: keep the SW out of the way.
test.use({ serviceWorkers: "block" });

const NAME = "Cartivo Demo (World)";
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
  await page.route("https://raw.githubusercontent.com/**", (route) => {
    requests.push(decodeURIComponent(route.request().url()));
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
