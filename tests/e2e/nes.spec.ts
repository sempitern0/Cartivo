import { test, expect } from "./fixtures.ts";
import { leaveGame, openBackups, openOptions, startDemo } from "./play.ts";
/** A previous exit snapshot shows «Continuar»; these tests start over. */
async function startOver(page: import("./fixtures.ts").Page) {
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
}
async function start(page: import("./fixtures.ts").Page) {
  await page.goto("/");
  await startDemo(page, "NES");
  await startOver(page);
  await expect
    .poll(async () =>
      Number(await page.locator("canvas").getAttribute("data-frames")),
    )
    .toBeGreaterThan(10);
}
test("real NES in Worker, pause on controls, SRAM backup and reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await start(page);
  const frameBefore = Number(
    await page.locator("canvas").getAttribute("data-frames"),
  );
  await expect
    .poll(async () =>
      Number(await page.locator("canvas").getAttribute("data-frames")),
    )
    .toBeGreaterThan(frameBefore + 3);
  await page.keyboard.down("KeyL");
  await page.waitForTimeout(150);
  await page.keyboard.up("KeyL");
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await openBackups(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const artifact = await download;
  const stream = await artifact.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const backup = JSON.parse(Buffer.concat(chunks).toString());
  expect(backup.bytes[0]).toBe(1);
  // Opciones → menu → Controles → the full page.
  await page.keyboard.press("Escape");
  await page
    .getByRole("dialog", { name: "En pausa" })
    .getByRole("button", { name: "Controles", exact: true })
    .click();
  await page.getByRole("link", { name: "Cambiar controles" }).click();
  await expect(
    page.getByRole("heading", { name: "Configurar controles", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Volver al juego", exact: false })
    .click();
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  await leaveGame(page);
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await openBackups(page);
  const download2 = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const s2 = await (await download2).createReadStream();
  const c2: Buffer[] = [];
  for await (const c of s2!) c2.push(Buffer.from(c));
  expect(JSON.parse(Buffer.concat(c2).toString()).bytes[0]).toBe(1);
  await page.screenshot({ path: "test-results/nes-demo.png", fullPage: true });
  expect(errors).toEqual([]);
});
test("unsupported local ROM produces a recoverable error", async ({ page }) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "invalid.nes",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("not a ROM"),
  });
  // The failure is told in the pause, which offers the way out.
  await expect(
    page.getByRole("dialog", { name: "En pausa" }).getByRole("alert"),
  ).toContainText("inválido");
  await leaveGame(page);
  await expect(
    page.getByRole("button", { name: "Añadir juego" }),
  ).toBeVisible();
});

test("single writer prevents simultaneous sessions for the same game", async ({
  page,
  context,
}) => {
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  const second = await context.newPage();
  await second.goto("/");
  await startDemo(second, "NES");
  await expect(second.getByRole("alert")).toContainText("otra pestaña");
  await second.close();
  await page.bringToFront();
  await leaveGame(page);
  await start(page);
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
});
test("SRAM import validates identity and survives reopening", async ({
  page,
}) => {
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await openBackups(page);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const stream = await (await downloading).createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream!) chunks.push(Buffer.from(c));
  const backup = JSON.parse(Buffer.concat(chunks).toString());
  await page.locator('input[type=file][accept*="json"]').setInputFiles({
    name: "wrong.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...backup, game: "wrong" })),
  });
  await expect(page.getByRole("alert")).toContainText("no pertenece");
  const { createHash } = await import("node:crypto");
  backup.bytes[0] = 5;
  backup.sha256 = createHash("sha256")
    .update(Uint8Array.from(backup.bytes))
    .digest("hex");
  await page.locator('input[type=file][accept*="json"]').setInputFiles({
    name: "valid.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.getByTestId("save-status")).toContainText(
    "Copia importada",
  );
  await leaveGame(page);
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await openBackups(page);
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const s = await (await dl).createReadStream();
  const b: Buffer[] = [];
  for await (const c of s!) b.push(Buffer.from(c));
  expect(JSON.parse(Buffer.concat(b).toString()).bytes[0]).toBe(5);
});
test("corrupt current SRAM recovers previous verified generation", async ({
  page,
}) => {
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await page.getByRole("button", { name: "Reanudar juego" }).click();
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  const frameBefore = Number(
    await page.locator("canvas").getAttribute("data-frames"),
  );
  await expect
    .poll(async () =>
      Number(await page.locator("canvas").getAttribute("data-frames")),
    )
    .toBeGreaterThan(frameBefore + 3);
  await page.keyboard.down("KeyL");
  await page.waitForTimeout(150);
  await page.keyboard.up("KeyL");
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await leaveGame(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("cartivo-saves", 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("sram", "readwrite");
          const store = tx.objectStore("sram");
          const cursor = store.openCursor();
          cursor.onsuccess = () => {
            const item = cursor.result;
            if (item) {
              const record = item.value;
              record.current.sha256 = "corrupt";
              item.update(record);
            }
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
  );
  await start(page);
  await expect(page.getByTestId("save-status")).toContainText("recuperada");
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openBackups(page);
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const s = await (await dl).createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of s!) chunks.push(Buffer.from(c));
  expect(JSON.parse(Buffer.concat(chunks).toString()).bytes[0]).toBe(0);
});
test("synthetic gamepad changes real emulated SRAM and disconnect pauses", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const p = {
      index: 0,
      id: "Synthetic standard pad",
      mapping: "standard",
      connected: true,
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0],
    };
    Object.assign(window, { nesPad: p });
    Object.defineProperty(navigator, "getGamepads", {
      value: () => (p.connected ? [p] : []),
    });
  });
  await start(page);
  // A is the right face button, by position (ADR-006).
  await page.evaluate(() => {
    (window as any).nesPad.buttons[1].pressed = true;
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    (window as any).nesPad.connected = false;
  });
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await openBackups(page);
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const stream = await (await dl).createReadStream();
  const bytes: Buffer[] = [];
  for await (const c of stream!) bytes.push(Buffer.from(c));
  expect(JSON.parse(Buffer.concat(bytes).toString()).bytes[0]).toBe(1);
});

test("keyboard remap from Controls is consumed by the real game", async ({
  page,
}) => {
  await page.goto("/#controles");
  await page
    .getByRole("button", { name: "Asignar tecla A", exact: true })
    .click();
  await page.keyboard.press("KeyC");
  await start(page);
  const before = Number(
    await page.locator("canvas").getAttribute("data-frames"),
  );
  await expect
    .poll(async () =>
      Number(await page.locator("canvas").getAttribute("data-frames")),
    )
    .toBeGreaterThan(before + 3);
  await page.keyboard.down("KeyC");
  await page.waitForTimeout(150);
  await page.keyboard.up("KeyC");
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("save-status")).toContainText(
    "Partida guardada",
  );
  await openBackups(page);
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const stream = await (await dl).createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream!) chunks.push(Buffer.from(c));
  expect(JSON.parse(Buffer.concat(chunks).toString()).bytes[0]).toBe(1);
});

test("cancel loading destroys the session without late navigation", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/*emulator.worker*", async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  await page.goto("/");
  await startDemo(page, "NES");
  await page.getByRole("button", { name: "Cancelar carga" }).click();
  await expect(
    page.getByRole("button", { name: "Añadir juego" }),
  ).toBeVisible();
  release();
  await expect(page.getByTestId("player-phase")).toHaveCount(0);
});

test("local MMC1 cartridge larger than old NROM cap loads in real worker", async ({
  page,
}) => {
  const { controlDemo } = await import(
    "../../packages/fixtures/src/control-demo.ts"
  );
  const demo = controlDemo();
  const rom = new Uint8Array(16 + 65536 + 8192);
  rom.set(demo.subarray(0, 16));
  rom[4] = 4;
  rom[6] = 0x12;
  for (let bank = 0; bank < 4; bank++)
    rom.set(demo.subarray(16, 16 + 16384), 16 + bank * 16384);
  rom.set(demo.subarray(16 + 16384), 16 + 65536);
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "original-mmc1-test.nes",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(rom),
  });
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await expect
    .poll(async () =>
      Number(await page.locator("canvas").getAttribute("data-frames")),
    )
    .toBeGreaterThan(10);
});

test("running game captures navigation keys and scroll until Escape", async ({
  page,
}) => {
  await start(page);
  await expect(page.locator("canvas")).toBeFocused();
  const initial = await page.evaluate(() => scrollY);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  // Over the picture the wheel belongs to the game.
  await page.locator("canvas").hover();
  await page.mouse.wheel(0, 500);
  await expect(page.locator("canvas")).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(initial);
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  await expect(
    page.getByRole("button", { name: "Reanudar juego" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("canvas")).not.toBeFocused();
});
test("Opciones › Controles opens Ajustes and comes back to the paused game", async ({
  page,
}) => {
  await start(page);
  await expect(page.locator("canvas")).toBeFocused();
  // A click on empty space keeps the game captured.
  await page.mouse.click(2, 300);
  await expect(page.locator("canvas")).toBeFocused();
  await openOptions(page);
  // Opciones → menu → Controles → the full page.
  await page.keyboard.press("Escape");
  await page
    .getByRole("dialog", { name: "En pausa" })
    .getByRole("button", { name: "Controles", exact: true })
    .click();
  await page.getByRole("link", { name: "Cambiar controles" }).click();
  await expect(
    page.getByRole("heading", { name: "Ajustes", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Volver al juego" }).click();
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  await expect(page.getByRole("dialog", { name: "En pausa" })).toBeVisible();
});
test("the game fills the window with nothing drawn over it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page);
  await expect(page.locator("canvas")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("header")).toBeHidden();
  // The pause button only appears when the mouse moves over the game.
  const pause = page.getByRole("button", { name: "Pausar juego" });
  await expect(pause).toHaveCSS("opacity", "0");
  await page.mouse.move(640, 360);
  await page.mouse.move(650, 370);
  await expect(pause).toHaveCSS("opacity", "1");
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
});
test("F toggles full screen; leaving it pauses safely", async ({ page }) => {
  await start(page);
  await page.keyboard.press("KeyF");
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(true);
  await expect(page.locator(".player")).toHaveClass(/immersive/);
  const box = await page.locator("canvas").boundingBox();
  // 8:7 pixels: 256 × 8/7 wide over 240 lines (pictureAspect()).
  expect(box!.width / box!.height).toBeCloseTo((256 * 8) / 7 / 240, 1);
  const screenHeight = await page.evaluate(() => innerHeight);
  expect(box!.y + box!.height).toBeLessThanOrEqual(screenHeight);
  await page.screenshot({
    path: "test-results/nes-fullscreen.png",
    fullPage: true,
  });
  // The pause covers the game in full screen too.
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  const menu = page.getByRole("dialog", { name: "En pausa" });
  await menu.getByRole("button", { name: "Reanudar juego" }).click();
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(false);
});
test("full screen from Opciones keeps the pause on top", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openOptions(page);
  await page.getByRole("button", { name: "Pantalla completa" }).click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(true);
  // A click only lands if the menu is drawn above the full-screen game.
  await page
    .getByRole("button", { name: "Salir de pantalla completa" })
    .click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(false);
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
});
test("a pause the browser closes by itself comes back", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  const menu = page.getByRole("dialog", { name: "En pausa" });
  await expect(
    menu.getByRole("button", { name: "Reanudar juego" }),
  ).toBeFocused();
  // As a repeated Android back gesture does, past the cancel event.
  await page.evaluate(() =>
    document.querySelector<HTMLDialogElement>("dialog.pause")!.close(),
  );
  await expect(page.locator("dialog.pause")).toHaveAttribute("open", "");
  await expect(
    menu.getByRole("button", { name: "Reanudar juego" }),
  ).toBeFocused();
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
});
test("video aspect and integer scaling switch without resetting the canvas", async ({
  page,
}) => {
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  const canvas = page.locator("canvas");
  await openOptions(page);
  await page.getByRole("radio", { name: /^Píxel entero/ }).check();
  await page.getByRole("radio", { name: /^Píxeles cuadrados/ }).check();
  await expect(canvas).toHaveAttribute("data-actual-scale", "integer");
  const size = await canvas.boundingBox();
  expect(Math.abs(size!.width / size!.height - 256 / 240)).toBeLessThan(0.02);
  await page.getByRole("switch", { name: /Suavizado/ }).check();
  await expect(canvas).toHaveClass(/smooth/);
  // Choices persist for NES on this device.
  await page.reload();
  await startDemo(page, "NES");
  await startOver(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openOptions(page);
  await expect(
    page.getByRole("radio", { name: /^Píxel entero/ }),
  ).toBeChecked();
  await expect(page.locator("canvas")).toHaveClass(/smooth/);
  await page
    .getByRole("button", { name: "Restablecer pantalla", exact: true })
    .click();
  // Back to «Automático», the default.
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-actual-scale",
    "auto",
  );
  await expect(page.locator("canvas")).not.toHaveClass(/smooth/);
  const fitted = await page.locator("canvas").boundingBox();
  expect(
    Math.abs(fitted!.width / fitted!.height - (256 * 8) / 7 / 240),
  ).toBeLessThan(0.02);
  await page.getByRole("radio", { name: /^Ajustar/ }).focus();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("region", { name: "Opciones", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Opciones" })).toBeFocused();
});

test("«Automático» draws a sharp whole multiple and keeps the picture when the window changes in pause", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page);
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-actual-scale", "auto");
  // Less than whole lines would fill: the whole height, from a buffer at a
  // whole multiple of 256 × 240 that the browser takes down smoothly.
  await expect(canvas).toHaveAttribute("data-sharp", "true");
  const width = Number(await canvas.getAttribute("width"));
  expect(width % 256).toBe(0);
  expect(width).toBeGreaterThan(256);
  expect(Number(await canvas.getAttribute("height")) % 240).toBe(0);
  // A new buffer clears the canvas: paused, the frame is drawn again.
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect(page.getByTestId("player-phase")).toHaveText("En pausa");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect
    .poll(async () => Number(await canvas.getAttribute("width")))
    .not.toBe(width);
  await expect
    .poll(() =>
      canvas.evaluate((c: HTMLCanvasElement) => {
        const { data } = c
          .getContext("2d")!
          .getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < data.length; i += 4)
          if (data[i] || data[i + 1] || data[i + 2]) return true;
        return false;
      }),
    )
    .toBe(true);
});

test("the screen stays on while the game runs, and not when turned off", async ({
  page,
}) => {
  // A Screen Wake Lock that records what the page asks for.
  await page.addInitScript(() => {
    const log: string[] = [];
    (window as unknown as { wakeLog: string[] }).wakeLog = log;
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        async request() {
          log.push("request");
          const sentinel = {
            released: false,
            async release() {
              sentinel.released = true;
              log.push("release");
            },
          };
          return sentinel;
        },
      },
    });
  });
  const wakeLog = () =>
    page.evaluate(() => (window as unknown as { wakeLog: string[] }).wakeLog);
  await start(page);
  await expect.poll(wakeLog).toEqual(["request"]);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await expect.poll(wakeLog).toEqual(["request", "release"]);
  // Turned off in Ajustes: playing again asks for nothing.
  await page.evaluate(() =>
    localStorage.setItem("cartivo:keep-awake:v1", "false"),
  );
  await page.getByRole("button", { name: "Reanudar juego" }).click();
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await page.waitForTimeout(300);
  expect(await wakeLog()).toEqual(["request", "release"]);
});

test("visible NES Start/Select buttons and safe reset preserve the session", async ({
  page,
}) => {
  await start(page);
  // Select and Start over the game are an option, for mouse-only players.
  await openOptions(page);
  await page
    .getByRole("button", { name: "Botones Select y Start en pantalla" })
    .click();
  await page.getByRole("button", { name: "Reanudar juego" }).click();
  await page.getByRole("button", { name: "Select · Q" }).click();
  await page.getByRole("button", { name: "Start · Enter" }).click();
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await openOptions(page);
  await page.getByRole("button", { name: "Reiniciar consola" }).click();
  // A reset powers the console on again: it runs from frame 0 by itself.
  await expect(page.getByTestId("toast")).toContainText("Consola reiniciada");
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await expect
    .poll(async () =>
      Number(await page.locator("canvas").getAttribute("data-frames")),
    )
    .toBeGreaterThan(5);
});

test("console reset keeps verified cartridge SRAM before returning to title", async ({
  page,
}) => {
  await start(page);
  await page.keyboard.down("KeyL");
  await page.waitForTimeout(160);
  await page.keyboard.up("KeyL");
  await openOptions(page);
  await page.getByRole("button", { name: "Reiniciar consola" }).click();
  await expect(page.getByTestId("player-phase")).toHaveText("Jugando");
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openBackups(page);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar partida" }).click();
  const stream = await (await downloading).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  expect(JSON.parse(Buffer.concat(chunks).toString()).bytes[0]).toBe(1);
});

test("TetaNES runs by default and JSNES can be chosen for the next game", async ({
  page,
}) => {
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openOptions(page);
  await page.getByText("Acerca de esta prueba").click();
  const tetanes = page.getByRole("radio", { name: /TetaNES/ });
  const jsnes = page.getByRole("radio", { name: /JSNES/ });
  await expect(tetanes).toBeChecked();
  await expect(page.locator(".core-choice")).toContainText(
    "TetaNES · WebAssembly · en uso",
  );
  await jsnes.check();
  await expect(page.getByTestId("core-pending")).toBeVisible();
  await leaveGame(page);
  await start(page);
  await page.getByRole("button", { name: "Pausar juego" }).click();
  await openOptions(page);
  await page.getByText("Acerca de esta prueba").click();
  await expect(page.locator(".core-choice")).toContainText(
    "JSNES · JavaScript · en uso",
  );
  await page.getByRole("radio", { name: /TetaNES/ }).check();
});
