// «Controles» in the pause: this console's buttons, the key and the pad
// button each one is on, a glance and back to the game.
import { expect, test, type Page } from "./fixtures.ts";
import { pauseGame, playDemo, playing } from "./play.ts";
import { demoStarts } from "./surface.ts";

const controls = (page: Page) =>
  page.getByRole("region", { name: /^Controles de / });

test("the pause shows this console's buttons with their keys; Esc goes back, Esc resumes", async ({
  page,
}) => {
  await page.goto("/");
  await playDemo(page, "PlayStation");
  await pauseGame(page);
  const menu = page.getByRole("dialog", { name: "En pausa" });
  const entry = menu.getByRole("button", { name: "Controles", exact: true });
  await entry.click();
  const panel = controls(page);
  await expect(panel).toBeVisible();
  // The console's own names, each with its key.
  const cross = panel.getByRole("row", { name: /Cruz/ });
  await expect(cross).toContainText("K");
  await expect(panel.getByRole("row", { name: /Triángulo/ })).toBeVisible();
  // No pad yet: it says how to show one.
  await expect(panel).toContainText("Pulsa un botón del mando");
  // The full page is one step away.
  await expect(
    panel.getByRole("link", { name: "Cambiar controles" }),
  ).toBeVisible();
  // Options no longer repeats it.
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(entry).toBeFocused();
  await page.keyboard.press("Escape");
  await playing(page);
});

test("with a pad, each button shows where it is on that pad", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      id: "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
      mapping: "standard",
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0, 0, 0],
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
  });
  await page.goto("/");
  await playDemo(page, "PlayStation");
  await pauseGame(page);
  await page
    .getByRole("dialog", { name: "En pausa" })
    .getByRole("button", { name: "Controles", exact: true })
    .click();
  const panel = controls(page);
  await expect(panel).toContainText("DualSense Wireless Controller");
  // By position: Cruz is the bottom button, ✕ on this pad.
  await expect(panel.getByRole("row", { name: /Cruz/ })).toContainText("✕");
  await expect(panel.getByRole("row", { name: /Círculo/ })).toContainText("○");
  // Positions as the pad prints them: Triangle is the top button, △.
  await expect(panel.getByRole("row", { name: /Triángulo/ })).toContainText(
    "△",
  );
  await expect(panel.getByRole("row", { name: /^L2/ })).toContainText("L2");
});

test("with the pad: Controles from the menu, B back to it, B to the game", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
      mapping: "standard",
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0, 0, 0],
    };
    Object.assign(window, { cartivoPad: pad });
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
  });
  const press = async (...buttons: number[]) => {
    const set = (down: boolean) =>
      page.evaluate(
        ([list, down]) => {
          const pad = (window as any).cartivoPad;
          for (const b of list as number[]) {
            pad.buttons[b].pressed = down;
            pad.buttons[b].value = down ? 1 : 0;
          }
        },
        [buttons, down] as const,
      );
    await set(true);
    await page.waitForTimeout(120);
    await set(false);
    await page.waitForTimeout(80);
  };
  await page.goto("/");
  await playDemo(page, "NES");
  await press(8, 9); // Select + Start
  const menu = page.getByRole("dialog", { name: "En pausa" });
  const entry = menu.getByRole("button", { name: "Controles", exact: true });
  for (
    let i = 0;
    i < 6 && !(await entry.evaluate((el) => el === document.activeElement));
    i++
  )
    await press(13); // down
  await expect(entry).toBeFocused();
  await press(0); // A
  const panel = controls(page);
  await expect(panel).toContainText("Xbox Wireless Controller");
  await expect(panel.getByRole("row", { name: /^A/ })).toContainText("A");
  await press(1); // B
  await expect(panel).toBeHidden();
  await expect(entry).toBeFocused();
  await press(1);
  await playing(page);
});

test("N64: the stick is its own, not the D-pad", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
      mapping: "standard",
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0, 0, 0],
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
  });
  await page.goto("/");
  // N64 draws with WebGL2 in a Worker, which some CI browsers lack.
  test.skip(!(await demoStarts(page, "N64")), "No WebGL2 in a Worker here.");
  await playing(page);
  await pauseGame(page);
  await page
    .getByRole("dialog", { name: "En pausa" })
    .getByRole("button", { name: "Controles", exact: true })
    .click();
  const panel = controls(page);
  await expect(panel.getByRole("row", { name: /^Cruceta/ })).not.toContainText(
    "stick",
  );
  await expect(panel.getByRole("row", { name: /^Stick/ })).toContainText(
    "Stick izq.",
  );
  // N64 A is the bottom button: A on this pad.
  await expect(panel.getByRole("row", { name: /^A\b/ })).toContainText("A");
});

test("the pad shown is the one that plays: the first standard pad", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const make = (index: number, id: string, mapping: string) => ({
      index,
      id,
      mapping,
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0, 0, 0],
    });
    const pads = [
      make(0, "Generic USB Joystick", ""),
      make(
        1,
        "DualSense Wireless Controller (Vendor: 054c Product: 0ce6)",
        "standard",
      ),
    ];
    Object.defineProperty(navigator, "getGamepads", { value: () => pads });
  });
  await page.goto("/");
  await playDemo(page, "PlayStation");
  await pauseGame(page);
  await page
    .getByRole("dialog", { name: "En pausa" })
    .getByRole("button", { name: "Controles", exact: true })
    .click();
  const panel = controls(page);
  await expect(panel).toContainText("DualSense Wireless Controller");
  await expect(panel.getByRole("row", { name: /Triángulo/ })).toContainText(
    "△",
  );
});
