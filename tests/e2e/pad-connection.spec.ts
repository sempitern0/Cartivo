// A pad that comes and goes: what the player is told and what the game does.
// Synthetic Gamepad API: these tests do not certify physical hardware.
import { expect, test, type Page } from "./fixtures.ts";
import { playDemo, playing } from "./play.ts";

const XBOX =
  "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const slots: (object | null)[] = [];
    Object.defineProperty(navigator, "getGamepads", { value: () => slots });
    Object.assign(window, {
      plug(index: number, id: string, mapping: string, buttons: number) {
        const gamepad = {
          index,
          id,
          mapping,
          connected: true,
          buttons: Array.from({ length: buttons }, () => ({
            pressed: false,
            value: 0,
          })),
          axes: buttons > 4 ? [0, 0, 0, 0] : [],
        };
        slots[index] = gamepad;
        window.dispatchEvent(
          Object.assign(new Event("gamepadconnected"), { gamepad }),
        );
      },
      unplug(index: number) {
        const gamepad = slots[index];
        slots[index] = null;
        window.dispatchEvent(
          Object.assign(new Event("gamepaddisconnected"), { gamepad }),
        );
      },
    });
  });
  await page.goto("/");
});

const plug = (page: Page, index: number, id: string, mapping: string, n = 17) =>
  page.evaluate(
    ([index, id, mapping, n]) => (window as any).plug(index, id, mapping, n),
    [index, id, mapping, n] as const,
  );
const notice = (page: Page) => page.getByTestId("pad-notice");

test("each pad says whether it can play", async ({ page }) => {
  await plug(page, 0, XBOX, "standard");
  await expect(notice(page)).toContainText("Mando conectado");
  await expect(notice(page)).toContainText("Xbox Wireless Controller");
  await plug(page, 1, "Remote", "", 3);
  await expect(notice(page)).toContainText("Mando no compatible");
  await plug(page, 2, "USB Gamepad", "", 10);
  await expect(notice(page)).toContainText("Mando sin configurar");
  await notice(page).getByRole("link", { name: "Asignar botones" }).click();
  await expect(
    page.getByRole("heading", { name: "Configurar controles" }),
  ).toBeVisible();
});

test("in mid-game: it joins, its loss pauses and says why, and it comes back in another slot", async ({
  page,
}) => {
  await playDemo(page, "NES");
  await plug(page, 0, XBOX, "standard");
  await expect(notice(page)).toContainText("Ya puedes jugar con él");
  await playing(page);
  await page.evaluate(() => (window as any).unplug(0));
  const menu = page.getByRole("dialog", { name: "En pausa" });
  await expect(menu.getByTestId("pad-notice")).toContainText(
    "Mando desconectado",
  );
  await plug(page, 2, XBOX, "standard");
  await expect(menu.getByTestId("pad-notice")).toContainText("Reanuda");
  await menu.getByRole("button", { name: "Reanudar juego" }).click();
  await playing(page);
});
