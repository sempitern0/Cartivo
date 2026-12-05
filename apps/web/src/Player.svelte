<script lang="ts">
  import LoadingSplash from "./LoadingSplash.svelte";
  import { onMount, tick } from "svelte";
  import GameStage from "./GameStage.svelte";
  import SavePanel from "./SavePanel.svelte";
  import ResumeOffer from "./ResumeOffer.svelte";
  import PerformanceDetails from "./PerformanceDetails.svelte";
  import GamePause from "./GamePause.svelte";
  import { whenTooSlow } from "../../../packages/runtime/src/slowness.ts";
  import PauseControls from "./PauseControls.svelte";
  import PauseOptions from "./PauseOptions.svelte";
  import { accentOf } from "./accent.ts";
  import { icons } from "./icons.ts";
  import { playUiCue, setGameRunning } from "./ui-sound.ts";
  import { ui } from "./input-mode.svelte.ts";
  import BackupPanel from "./BackupPanel.svelte";
  import AboutCore from "./AboutCore.svelte";
  import { DisplaySettings } from "./display.svelte.ts";
  import { FrameMetrics } from "../../../packages/media/src/frame-metrics.ts";
  import { gpuRenderer } from "./gpu.ts";
  import { performanceReport } from "./performance-report.ts";
  import { FramePacer } from "../../../packages/media/src/frame-pacer.ts";
  import { slotNames } from "./saves.ts";
  import { downloadJson } from "./download.ts";
  import { stateFileName } from "../../../packages/storage/src/state-file.ts";
  import { EmulatorClient } from "../../../packages/runtime/src/client.ts";
  import type { DiscTrayState } from "../../../packages/runtime/src/protocol.ts";
  import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";
  import {
    readCore,
    writeCore,
  } from "../../../packages/runtime/src/core-preference.ts";
  import type {
    StateMeta,
    StateSlot,
  } from "../../../packages/storage/src/states.ts";
  import { GameSound } from "./sound.svelte.ts";
  import { screenLines, surfaceFor, threadsProblem } from "./surface.ts";
  import {
    firstRenderCeiling,
    pictureOptions,
    readRenderCeiling,
    writeRenderCeiling,
    type DisplayPreferences,
  } from "../../../packages/media/src/display-preferences.ts";
  import { renderScale } from "../../../packages/runtime/src/render-scale.ts";
  import { claimPadWhile } from "./pad-navigation.svelte.ts";
  import { isPauseGesture } from "../../../packages/input/src/ui-navigation.ts";
  import { captureGameInput } from "./game-capture.ts";
  import { InputCapture } from "../../../packages/input/src/capture.ts";
  import { keyLabel } from "../../../packages/input/src/nes-input.ts";
  import { rememberGames } from "../../../packages/storage/src/library.ts";
  import { loadFields, sourceTitle, type GameSource } from "./game-source.ts";
  import {
    getPadPreference,
    KEYBOARD_KEY,
    readKeyboard,
  } from "../../../packages/input/src/preferences.ts";
  import { profiles } from "./profile.svelte.ts";
  import {
    readKeepAwake,
    ScreenWake,
    type WakeLockApi,
  } from "../../../packages/media/src/screen-wake.ts";
  let {
    source,
    visible = true,
    autostart = false,
    canRemember = true,
    openSaves = false,
    onclose,
    system,
  }: {
    /** System being played (packages/runtime/src/systems.ts). */
    system: SystemInfo;
    source: GameSource;
    visible?: boolean;
    autostart?: boolean;
    /** False when the browser cannot keep ROM copies (no OPFS): never ask. */
    canRemember?: boolean;
    /** «Partidas» from the start screen: loaded, paused, with Partidas open. */
    openSaves?: boolean;
    onclose: () => void;
  } = $props();
  /** A game on several discs (ADR-015): its tray, from the Worker. */
  let discs = $state.raw<DiscTrayState>();
  /** The screen stays on while the game runs (Ajustes › Pantalla). */
  const wake = new ScreenWake(
    (globalThis.navigator as { wakeLock?: WakeLockApi } | undefined)
      ?.wakeLock,
  );
  let phase = $state<"ready" | "loading" | "running" | "paused" | "error">(
    "ready",
  );
  let notice = $state.raw<HTMLDivElement>();
  let problem = $state("");
  let saveStatus = $state("");
  /** This browser cannot save at all; the game runs without saving. */
  let noStorage = $state("");
  let battery = $state(false);
  let frames = $state(0);
  // The player is remounted for each game ({#key} in App), so the system
  // is fixed for its lifetime and reading its initial value is intended.
  // svelte-ignore state_referenced_locally
  let coreChoice = $state<string>(source.kind === "library" && source.resumeState ? source.resumeState.core : readCore(system));
  // «Partidas»: full-console snapshots (ADR-009).
  let saves = $state.raw<StateMeta[]>([]);
  /** Loading until the game first runs: no pause flashes in between. */
  let starting = $state(true);
  /** What the pause shows beside its menu (ADR-024). */
  let pauseView = $state<"menu" | "saves" | "options" | "controls">("menu");
  let resumeOffer = $state.raw<StateMeta>();
  let toast = $state("");
  let hasPlayed = false;
  let exitSaveFailed = $state(false);
  let toastTimer = 0;
  /**
   * A performance notice (ADR-026): not an error, no error sound, the game
   * goes on; it stays long enough to read.
   */
  let advice = $state("");
  let adviceTimer = 0;
  function advise(message: string) {
    advice = message;
    clearTimeout(adviceTimer);
    adviceTimer = window.setTimeout(() => (advice = ""), 9000);
  }
  function notify(message: string) {
    toast = message;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast = ""), 2600);
  }
  /** Why the last saveSlot failed, for the callers that report it themselves. */
  let saveFailure = "";
  async function saveSlot(slot: StateSlot, quiet = false) {
    saveFailure = "";
    if (!client || phase === "loading" || phase === "error") return false;
    try {
      const r = await client.request("state-save", { slot });
      saves = r.states ?? saves;
      const where = slotNames[slot].toLowerCase();
      if (r.saveError)
        problem = `Partida guardada en ${where}, pero la memoria del cartucho no se pudo guardar: ${r.saveError}`;
      else if (!quiet) notify(`Partida guardada en ${where}.`);
      return true;
    } catch (e) {
      saveFailure = e instanceof Error ? e.message : "";
      if (!quiet) problem = saveFailure || "No se pudo guardar la partida";
      return false;
    }
  }
  async function loadSlot(slot: StateSlot) {
    if (!client || phase === "loading" || phase === "error") return;
    const wasRunning = phase === "running";
    if (wasRunning) await pause();
    try {
      const r = await client.request("state-load", { slot });
      saves = r.states ?? saves;
      frames = r.frames ?? frames;
      discs = r.discs ?? discs;
      resumeOffer = undefined;
      pauseView = "menu";
      problem = "";
      notify(`Partida cargada: ${slotNames[slot].toLowerCase()}.`);
      await resume();
    } catch (e) {
      problem = e instanceof Error ? e.message : "No se pudo cargar la partida";
    }
  }
  async function deleteSlot(slot: StateSlot) {
    if (!client) return;
    try {
      const r = await client.request("state-delete", { slot });
      saves = r.states ?? saves;
    } catch (e) {
      problem = e instanceof Error ? e.message : "No se pudo borrar la partida";
    }
  }
  async function exportSlot(slot: StateSlot) {
    if (!client) return;
    try {
      const { stateFile } = await client.request("state-export", { slot });
      if (!stateFile) throw Error("No hay partida que exportar");
      downloadJson(stateFileName(system.id, slot, stateFile.createdAt), stateFile);
      notify("Partida exportada.");
    } catch (e) {
      problem = e instanceof Error ? e.message : "No se pudo exportar la partida";
    }
  }
  async function importState(stateFile: object) {
    if (!client) return;
    try {
      const r = await client.request("state-import", { stateFile });
      saves = r.states ?? saves;
      problem = "";
      notify("Partida importada.");
    } catch (e) {
      problem = e instanceof Error ? e.message : "No se pudo importar la partida";
    }
  }
  async function showSaves() {
    if (phase === "running") await pause();
    pauseView = "saves";
  }
  // Demo hint: the first face buttons with this console's own names.
  const demoHint = $derived.by(() => {
    const keys = readKeyboard(profiles.key(KEYBOARD_KEY));
    const face = system.buttons
      .filter((a) => a !== "start" && a !== "select")
      .slice(0, 3)
      .map(
        (a) =>
          `${keyLabel(keys[a])} = ${system.labels?.[a] ?? a.toUpperCase()}`,
      );
    return `WASD o flechas para moverte · ${face.join(" · ")}.`;
  });
  let runningCore = $state<string>();
  function chooseCore(id: string) {
    coreChoice = id;
    writeCore(system, id);
  }
  let busy = $state(false);
  let viewport = $state.raw<HTMLElement>();
  let fullscreen = $state(false);
  let fullscreenAvailable = $state(false);
  /** Select and Start over the game, for mouse-only players (Opciones). */
  let tapButtons = $state(false);
  /** «Esc (or Select + Start) para pausar», only at the start of a game. */
  let hint = $state(false);
  let hintTimer = 0;
  /** The mouse moved over the game: show the pause button for a moment. */
  let pointerNear = $state(false);
  let pointerTimer = 0;
  function revealPause() {
    pointerNear = true;
    clearTimeout(pointerTimer);
    pointerTimer = window.setTimeout(() => (pointerNear = false), 2000);
  }
  // svelte-ignore state_referenced_locally
  const display = new DisplaySettings(system);
  let scaleFallback = $state(false);
  let screen = $state.raw<HTMLCanvasElement>();
  /**
   * The picture's size now: a console whose video mode changes it (Mega
   * Drive H32/H40, SNES hi-res, PAL, PS1 modes) sends it with each frame.
   * The display aspect stays the system's: a TV showed every mode in 4:3.
   */
  let picture = $state<{ width: number; height: number }>();
  /** The last frame of a core that sends pixels; the stage draws it. */
  let frame = $state.raw<ImageData>();
  const video = $derived(
    picture
      ? {
          ...system.video,
          sourceWidth: picture.width,
          sourceHeight: picture.height,
        }
      : system.video,
  );
  let frameElement = $state.raw<HTMLDivElement>();
  // Reactive: BackupPanel receives it as a prop.
  let client = $state.raw<EmulatorClient>();
  const sound = new GameSound();
  let active = true;
  let loop = 0;
  // The system's nominal rate until the core reports the game's own (PAL);
  // the pacer follows it.
  // svelte-ignore state_referenced_locally
  let frameRate = $state(system.frameRate);
  const pacer = $derived(
    new FramePacer(frameRate, undefined, undefined, !!system.slowMotion),
  );
  /** Percent of the game's speed, while a slow-motion system runs below it. */
  let speed = $state<number>();
  let speedAt = 0;
  /** Multiple of the console's resolution this game is drawn at (surface). */
  let drawnScale = 1;
  /** The most «auto» may draw here: learned, or where this device starts. */
  const ceiling = () =>
    readRenderCeiling(
      system.id,
      undefined,
      firstRenderCeiling(system.id, gpuRenderer()),
    );
  /** Seconds in a row a slow-motion game has been clearly below its speed. */
  let slowSeconds = 0;
  /**
   * «Automática» was too much for this device: the next game opens one
   * step lower. Says so once; a resolution the player fixed is theirs.
   */
  /** «auto» lowered the next session's resolution during this one. */
  let loweredThisSession = false;
  function lowerResolution() {
    if (display.resolution !== "auto" || drawnScale <= 1) return false;
    writeRenderCeiling(system.id, drawnScale - 1);
    drawnScale = 1; // once per game
    return true;
  }
  const metrics = new FrameMetrics();
  /** «Copiar informe»: this session's numbers, for comparing two runs. */
  const report = () => {
    const snapshot = metrics.snapshot();
    return performanceReport({
      game: sourceTitle(source),
      system: system.name,
      speed: frameRate ? snapshot.fps / frameRate : 0,
      scale: system.surface ? drawnScale : undefined,
      fps: snapshot.fps,
      meanMs: snapshot.meanMs,
      p95Ms: snapshot.p95Ms,
      timing: snapshot.core,
      renderer: gpuRenderer(),
      threads: navigator.hardwareConcurrency,
      memoryGb: (navigator as Navigator & { deviceMemory?: number })
        .deviceMemory,
      userAgent: navigator.userAgent,
      core: runningCore,
    });
  };
  let diagnostics = $state.raw(metrics.snapshot());
  let loadMs = $state<number>();
  // svelte-ignore state_referenced_locally
  const ownStick = !!system.analogStick;
  const controls = new InputCapture(
    readKeyboard(profiles.key(KEYBOARD_KEY)),
    () => navigator.getGamepads?.() ?? [],
    getPadPreference,
    ownStick,
  );
  function fail(e: unknown) {
    phase = "error";
    if (battery) saveStatus = "Guardado sin confirmar.";
    problem = e instanceof Error ? e.message : "No se pudo iniciar la sesión";
    sound.pause();
    controls.clear();
  }
  async function start() {
    if (phase !== "ready") return;
    phase = "loading";
    problem = "";
    sound.start();
    const loadStarted = performance.now();
    client = new EmulatorClient(
      new Worker(new URL("./emulator.worker.ts", import.meta.url), {
        type: "module",
      }),
    );
    try {
      // A core that draws itself gets the game canvas (ADR-017); after the
      // transfer the page never touches its pixels again.
      picture = undefined; // the new game's first frame tells its size
      frame = undefined;
      const isolation = system.threads && threadsProblem();
      if (isolation) throw Error(isolation);
      const canvas = system.surface ? surfaceFor(screen) : undefined;
      // Rendered for the screen, not the window: full screen needs no change.
      loweredThisSession = false;
      drawnScale = canvas
        ? renderScale(
            display.resolution,
            screenLines(),
            system.video.sourceHeight,
            ceiling(),
          )
        : 1;
      const r = await client.request(
        "load",
        {
          ...loadFields(source, canRemember && rememberGames()),
          system: system.id,
          profile: profiles.id,
          core: coreChoice,
          canvas,
          scale: canvas ? drawnScale : undefined,
          picture: system.picture ? pictureOptions(display) : undefined,
        },
        canvas ? [canvas] : [],
      );
      loadMs = performance.now() - loadStarted;
      runningCore = r.core;
      if (!active) return;
      frameRate = r.frameRate ?? system.frameRate;
      battery = !!r.battery;
      discs = r.discs;
      saves = r.states ?? [];
      noStorage = r.storageError ?? "";
      saveStatus = noStorage
        ? noStorage
        : r.recovered
          ? "Partida recuperada desde la generación anterior."
          : battery
            ? "Guardado automático preparado."
            : "Este cartucho no tiene batería; usa Partidas para guardar.";
      phase = "paused";
      if (r.libraryError) problem = r.libraryError;
      // A disc is copied while it plays; its outcome comes with a frame.
      if (r.remembering)
        notify(
          `Guardando el disco en «Juegos» (${Math.ceil(r.remembering / 2 ** 20)} MB)…`,
        );
      const exit = saves.find((s) => s.slot === "auto" && system.cores.some((core) => core.id === coreChoice && s.core === core.id && s.coreVersion === core.version));
      // «Continuar» from the home screen goes straight to the exit snapshot.
      if (source.kind === "library" && source.resume && (source.resumeState || exit))
        await loadSlot(source.resumeState?.slot ?? "auto");
      else if (openSaves) await showSaves();
      else {
        // Offer to continue from the exit snapshot instead of starting over.
        resumeOffer = exit;
        if (!resumeOffer) await resume();
      }
    } catch (e) {
      client?.dispose();
      if (active) fail(e);
    } finally {
      starting = false;
    }
  }
  async function resume() {
    if (phase !== "paused" || busy || !visible) return;
    sound.resume();
    if (!active || !visible) return;
    if (pauseOpen) playUiCue("close");
    // Playing without choosing «Continuar» starts over from power-on.
    resumeOffer = undefined;
    controls.start(readKeyboard(profiles.key(KEYBOARD_KEY)));
    pacer.start(performance.now());
    metrics.reset(performance.now());
    phase = "running";
    hasPlayed = true;
    pauseView = "menu";
    if (!hintTimer) {
      hint = true;
      hintTimer = window.setTimeout(() => (hint = false), 4000);
    }
    await tick();
    screen?.focus({ preventScroll: true });
    loop = requestAnimationFrame(pump);
  }
  async function pause() {
    if (phase !== "running") return;
    phase = "paused";
    diagnostics = metrics.snapshot();
    cancelAnimationFrame(loop);
    controls.clear();
    sound.pause();
    busy = true;
    try {
      const r = await client?.request("pause");
      if (r?.saved) saveStatus = "Partida guardada en este dispositivo.";
    } catch (e) {
      problem =
        e instanceof Error
          ? e.message
          : "No se pudo guardar. Exporta una copia antes de salir.";
      saveStatus = "Guardado sin confirmar.";
    } finally {
      busy = false;
      hint = false;
    }
  }
  $effect(() => {
    if (!visible && phase === "running") void pause();
  });
  // One pause for every input (ADR-024), unless the continue offer or
  // another page (Ajustes) is on screen. A game that failed keeps it open
  // with the way out.
  const pauseOpen = $derived(
    (phase === "paused" || phase === "error") &&
      visible &&
      !resumeOffer &&
      !starting,
  );
  // The game's sound has the speakers: interface sounds wait (ADR-024).
  $effect(() => {
    setGameRunning(phase === "running");
    return () => setGameRunning(false);
  });
  $effect(() => {
    if (problem) playUiCue("error");
  });
  // While the game runs the pad is the game's; paused, it drives the menus.
  claimPadWhile("player", () => phase === "running");
  $effect(() => {
    const message = problem;
    if (message && visible)
      void tick().then(() => {
        if (active && visible && problem === message)
          notice?.scrollIntoView({ block: "nearest" });
      });
  });
  async function pump(now: number) {
    if (phase !== "running" || !visible || !active) return;
    const reading = controls.read();
    if (reading.lost) {
      await pause();
      return;
    }
    const input = reading.input;
    // The pause gesture never reaches the game; the menus take the pad.
    // (Made on a pad, PadActivity has already switched to «Mando».)
    if (reading.ready && isPauseGesture(input)) {
      await pause();
      return;
    }
    if (!reading.ready) {
      pacer.start(now);
      metrics.reset(now);
      loop = requestAnimationFrame(pump);
      return;
    }
    const step = pacer.step(now);
    if ("tooSlow" in step) {
      const verdict = whenTooSlow({
        loweredBefore: loweredThisSession,
        lowered: lowerResolution(),
        slowMotion: false,
      });
      if (!verdict.pause) {
        // A performance notice: play goes on, counting stalls afresh.
        loweredThisSession = true;
        if (verdict.message) advise(verdict.message);
        pacer.start(now);
        loop = requestAnimationFrame(pump);
        return;
      }
      problem = verdict.message;
      await pause();
      return;
    }
    const count = step.frames;
    if (!count) {
      loop = requestAnimationFrame(pump);
      return;
    }
    try {
      const requestedAt = performance.now();
      const r = await client!.request("advance", {
        count,
        input,
        analog: reading.analog,
      });
      const completedAt = performance.now();
      if (active && phase === "running")
        metrics.record(completedAt, completedAt - requestedAt, count, r.timing);
      if (system.slowMotion && completedAt - speedAt > 1000) {
        speedAt = completedAt;
        const { samples, fps } = metrics.snapshot();
        const percent = Math.round((fps / frameRate) * 100);
        speed = samples >= 30 && percent < 95 ? percent : undefined;
        slowSeconds = speed !== undefined && speed < 85 ? slowSeconds + 1 : 0;
        if (slowSeconds >= 5 && lowerResolution())
          advise(
            whenTooSlow({ lowered: true, slowMotion: true, loweredBefore: false })
              .message,
          );
      }
      if (!active) return;
      if (r.pixels && screen) {
        const width = r.width ?? system.video.sourceWidth;
        const height = r.height ?? system.video.sourceHeight;
        // A new mode: the stage lays the canvas out for its size.
        if (picture?.width !== width || picture?.height !== height)
          picture = { width, height };
        frame = new ImageData(new Uint8ClampedArray(r.pixels), width, height);
      }
      frames = r.frames ?? frames;
      if (r.remembered) notify("Disco guardado en «Juegos».");
      if (r.libraryError) problem = r.libraryError;
      if (r.saveError) {
        problem = r.saveError;
        await pause();
        return;
      }
      if (r.saved) saveStatus = "Partida guardada en este dispositivo.";
      if (phase === "running" && visible && r.audio) sound.push(r.audio);
    } catch (e) {
      fail(e);
      return;
    }
    if (phase === "running") loop = requestAnimationFrame(pump);
  }
  /** Player shortcuts while playing; the rest of the keys go to the game. */
  function shortcut(e: KeyboardEvent) {
    // F: full screen (a key press is a user gesture; a pad's is not).
    if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      void toggleFullscreen();
      return true;
    }
    if ((e.code === "F5" || e.code === "F9") && !e.repeat) {
      // Never let F5 reload the page during a game.
      void (e.code === "F5" ? saveSlot("1") : loadSlot("1"));
      return true;
    }
    if (e.code === "Escape") {
      if (document.fullscreenElement === viewport)
        void document.exitFullscreen().catch(() => {});
      void pause();
      return true;
    }
    return false;
  }
  function tapControl(action: "start" | "select") {
    if (phase !== "running") return;
    controls.tap(action);
  }
  /** A display choice; picture options also reach the core (next frame). */
  async function changeDisplay(patch: Partial<DisplayPreferences>) {
    display.set(patch);
    if (!client || !system.picture) return;
    if (patch.dithering === undefined && patch.internalScale === undefined)
      return;
    try {
      await client.request("picture", { picture: pictureOptions(display) });
    } catch (error) {
      problem =
        error instanceof Error ? error.message : "No se pudo cambiar la imagen";
    }
  }
  /** Swaps the disc as a player would: the lid opens and closes again. */
  async function changeDisc(index: number) {
    if (!client || busy || !discs || index === discs.current) return;
    busy = true;
    try {
      discs = (await client.request("disc", { disc: index })).discs ?? discs;
      notify(`Disco ${index + 1} puesto. La tapa se cierra en unos segundos.`);
    } catch (error) {
      problem = error instanceof Error ? error.message : "No se pudo cambiar de disco";
    } finally {
      busy = false;
    }
  }
  async function resetConsole() {
    if (phase === "running") await pause();
    if (phase !== "paused" || busy || saveStatus === "Guardado sin confirmar.")
      return;
    busy = true;
    try {
      const result = await client!.request("reset");
      frames = result.frames ?? 0;
      controls.clear();
      // Never leave the previous game's last frame on screen (a surface
      // core repaints its own canvas).
      if (!system.surface)
        screen?.getContext("2d")?.clearRect(0, 0, screen.width, screen.height);
      saveStatus = result.saved ? "Partida guardada antes de reiniciar." : saveStatus;
      problem = "";
      resumeOffer = undefined;
    } catch (error) {
      problem = error instanceof Error ? error.message : "No se pudo reiniciar la consola";
      return;
    } finally {
      busy = false;
    }
    // A reset is a power cycle: the console starts running again.
    notify("Consola reiniciada.");
    await resume();
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === viewport)
        await document.exitFullscreen();
      else {
        await viewport?.requestFullscreen();
        notify("Pulsa Escape para salir de pantalla completa.");
      }
    } catch (e) {
      problem =
        "No se pudo activar pantalla completa. Puedes seguir jugando en esta ventana.";
    }
  }
  async function enableSound() {
    if (!(await sound.enable(phase === "running")))
      problem = "El navegador no ha podido activar el sonido.";
  }
  // Closing always goes through the same path: pause (SRAM flush confirmed by
  // the worker), then dispose.
  async function close() {
    const finish = onclose;
    if (phase === "loading") {
      client?.dispose();
      sound.close();
      finish();
      return;
    }
    // Wait for an in-flight save/pause instead of ignoring «Salir».
    for (let i = 0; busy && i < 50; i++)
      await new Promise((r) => setTimeout(r, 50));
    if (busy) return;
    if (phase === "running") await pause();
    // Exit snapshot so the next opening can continue from here. Skipped
    // while the continue offer is pending: nothing has been played yet.
    if (phase === "paused" && hasPlayed && !resumeOffer && !noStorage) {
      exitSaveFailed = !(await saveSlot("auto", true));
      if (exitSaveFailed) {
        problem = `No se pudo guardar la partida al salir${saveFailure ? ` (${saveFailure.replace(/\.$/, "")})` : ""}. Reintenta Salir o exporta una ranura desde Partidas antes de cerrar.`;
        return;
      }
    }
    if (saveStatus === "Guardado sin confirmar.") {
      problem =
        "Exporta una copia antes de cerrar: el guardado local no se ha confirmado.";
      return;
    }
    client?.dispose();
    sound.close();
    finish();
  }
  onMount(() => {
    fullscreenAvailable = !!document.fullscreenEnabled;
    if (autostart) void start();
    const fullscreenChange = () => {
      const was = fullscreen;
      fullscreen = document.fullscreenElement === viewport;
      if (was && !fullscreen) void pause();
    };
    const release = captureGameInput({
      playing: () => phase === "running" && visible,
      screen: () => screen,
      picture: () => frameElement,
      shortcut,
      keyDown: (code, repeat) => controls.keyDown(code, repeat),
      keyUp: (code) => controls.keyUp(code),
    });
    document.addEventListener("fullscreenchange", fullscreenChange);
    const blur = () => {
      void pause();
    };
    const hide = () => {
      // Back on the page: the lock the browser dropped is taken again.
      if (!document.hidden) void wake.visible();
      if (!document.hidden || phase !== "running") return;
      // Mobile may kill a hidden tab: keep an exit snapshot as well.
      void pause().then(() => saveSlot("auto", true));
    };
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", hide);
    return () => {
      active = false;
      cancelAnimationFrame(loop);
      controls.clear();
      sound.close();
      client?.dispose();
      release();
      document.removeEventListener("fullscreenchange", fullscreenChange);
      if (document.fullscreenElement === viewport)
        void document.exitFullscreen().catch(() => {});
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", hide);
      void wake.set(false);
    };
  });
  // Only while the game runs: paused, in a menu or closed, the screen rests.
  $effect(() => {
    void wake.set(phase === "running" && readKeepAwake());
  });
</script>

<section
  bind:this={viewport}
  class="player"
  class:live={visible}
  class:playing={phase === "running"}
  class:immersive={fullscreen}
  style={`--accent: ${accentOf(system)}`}
  aria-label={`Reproductor ${system.name}`}
  data-pad-scope
>
  <!-- The title is for assistive technology: nothing covers the game. -->
  <h1 class="visually-hidden">{sourceTitle(source)}</h1>
  <p data-testid="player-phase" class="visually-hidden" aria-live="polite">
    {phase === "running"
      ? "Jugando"
      : phase === "paused"
        ? "En pausa"
        : phase === "error"
          ? "No se pudo continuar"
          : ""}
  </p>
  {#if !pauseOpen}<p
      data-testid="save-status"
      class="visually-hidden"
      aria-live="polite"
    >
      {saveStatus}
    </p>{/if}
  {#if problem && !pauseOpen}<div
      bind:this={notice}
      class="notice"
      role="alert"
      tabindex="-1"
    >
      {problem}
    </div>{/if}
  <!-- Canvas is a focused keyboard-controlled game surface; Escape releases input capture.
       pointermove only reveals «Pausar juego» (a real button): nothing to act on here. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={frameElement}
    class="frame"
    class:presenting={frames > 0 || !!resumeOffer || phase === "loading"}
    onpointermove={revealPause}
  >
    {#if phase === "loading"}
      <LoadingSplash {system} title={sourceTitle(source)} />
    {/if}
    {#if resumeOffer && phase === "paused"}
      <ResumeOffer
        offer={resumeOffer}
        oncontinue={() => loadSlot("auto")}
        onrestart={() => resume()}
        onsaves={() => {
          resumeOffer = undefined;
          pauseView = "saves";
        }}
        onexit={() => close()}
      />
    {/if}
    <div class="game-stage-wrapper">
      <GameStage
        {video}
        {frame}
        label={system.name}
        bind:screen
        bind:fallback={scaleFallback}
        {frames}
        scaleMode={display.scale}
        aspectMode={display.aspect}
        smooth={display.smooth}
      />
    </div>
  </div>
  {#if phase === "loading"}<button
      class="corner cancel"
      onclick={() => close()}>Cancelar carga</button
    >{/if}
  {#if phase === "running"}
    {#if hint}<p class="game-hint" role="status">
        {ui.current === "pad" ? "Select + Start" : "Esc"} para pausar
      </p>{/if}
    {#if speed !== undefined}<p
        class="corner speed"
        data-testid="game-speed"
        title="Este dispositivo no alcanza la velocidad del juego: va a cámara lenta en vez de pausarse."
      >
        Velocidad {speed} %
      </p>{/if}
    <button
      class="pause-button"
      class:shown={pointerNear}
      aria-label="Pausar juego"
      onclick={() => pause()}
      onfocus={revealPause}>{@html icons.pause}</button
    >
    {#if tapButtons}<div class="taps">
        <button onclick={() => tapControl("select")}>Select · Q</button>
        <button onclick={() => tapControl("start")}>Start · Enter</button>
      </div>{/if}
  {/if}
  {#if sound.ready === false && phase === "running"}<button
      class="corner sound-button"
      onclick={enableSound}>Activar sonido</button
    >{/if}
  {#if noStorage && !pauseOpen}<p class="corner storage" role="status">
      {noStorage}
    </p>{/if}
  {#if advice && !pauseOpen}<p class="advice corner" role="status">
      {advice}
    </p>{/if}
  {#if toast && !pauseOpen}<p class="toast corner" role="status" data-testid="toast">
      {toast}
    </p>{/if}
  {#if pauseOpen}
    <GamePause
      title={sourceTitle(source)}
      systemName={system.name}
      accent={accentOf(system)}
      {busy}
      failed={phase === "error"}
      savesAvailable={!noStorage}
      view={pauseView}
      {problem}
      hint={noStorage ||
        (source.kind === "demo" ? demoHint : undefined)}
      {toast}
      {saveStatus}
      onresume={resume}
      onsave={() => saveSlot("1")}
      onsaves={showSaves}
      onoptions={() => (pauseView = "options")}
      oncontrols={() => (pauseView = "controls")}
      onexit={() => close()}
      onback={() => (pauseView = "menu")}
      ondiscard={saveStatus === "Guardado sin confirmar." || exitSaveFailed
        ? () => {
            client?.dispose();
            sound.close();
            onclose();
          }
        : undefined}
    >
      {#snippet section()}
        {#if pauseView === "saves"}
          <SavePanel
            {saves}
            systemId={system.id}
            {battery}
            onsave={(slot) => saveSlot(slot)}
            onload={loadSlot}
            ondelete={deleteSlot}
            onexport={exportSlot}
            onimport={importState}
            onproblem={(message) => (problem = message)}
            onclose={() => (pauseView = "menu")}
          />
        {:else if pauseView === "controls"}
          <PauseControls {system} onclose={() => (pauseView = "menu")} />
        {:else if pauseView === "options"}
          <PauseOptions
            {video}
            scaleMode={display.scale}
            aspectMode={display.aspect}
            smooth={display.smooth}
            resolution={system.surface ? display.resolution : undefined}
            picture={system.picture ? pictureOptions(display) : undefined}
            autoScale={renderScale(
              "auto",
              screenLines(),
              system.video.sourceHeight,
              ceiling(),
            )}
            fallback={scaleFallback}
            note={display.note}
            {busy}
            audioReady={sound.ready}
            muted={sound.muted}
            {fullscreen}
            {fullscreenAvailable}
            {tapButtons}
            {discs}
            failed={phase === "error"}
            ondisplay={changeDisplay}
            onmute={() => sound.toggleMute()}
            onsound={enableSound}
            onfullscreen={toggleFullscreen}
            ontapbuttons={() => (tapButtons = !tapButtons)}
            ondisc={changeDisc}
            onreset={resetConsole}
            onclose={() => (pauseView = "menu")}
          >
            {#if battery}
              <BackupPanel
                {client}
                systemId={system.id}
                paused={phase === "paused"}
                bind:busy
                onstatus={(message) => (saveStatus = message)}
                onproblem={(message) => (problem = message)}
                onimported={() => {
                  frames = 0;
                  saveStatus =
                    "Copia importada. Reanuda para reiniciar con ese progreso.";
                  problem = "";
                }}
              />
            {/if}
            <AboutCore
              {system}
              choice={coreChoice}
              running={runningCore}
              {frameRate}
              onchoose={chooseCore}
            />
            <PerformanceDetails {diagnostics} {loadMs} report={report} />
          </PauseOptions>
        {/if}
      {/snippet}
    </GamePause>
  {/if}
</section>

<style>
  .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
  /* Playing is the whole window (ADR-024): only the game, on black. The page
     around it (header, Ajustes) comes back when the player is not shown. */
  :global(body:has(.player.live)) { overflow: hidden; }
  :global(body:has(.player.live) main > header) { visibility: hidden; }
  .player {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    flex-direction: column;
    background: #000;
    animation: player-enter 220ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .player:fullscreen { width: 100%; height: 100%; }
  .frame { position: relative; flex: 1; min-height: 0; display: flex; opacity: 0.45; transition: opacity 180ms ease-out; }
  .frame.presenting { opacity: 1; }
  .game-stage-wrapper { flex: 1; min-height: 0; }
  .game-stage-wrapper :global(.stage) { background: #000; }
  @keyframes player-enter {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  .notice {
    position: absolute;
    z-index: var(--z-overlay);
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    max-width: min(640px, calc(100% - 32px));
    margin: 0;
    padding: 14px 18px;
    border: 1px solid var(--coral);
    border-radius: 10px;
    background: #34202a;
    color: var(--text);
    overflow-wrap: anywhere;
  }
  .game-hint {
    position: absolute;
    z-index: var(--z-overlay);
    top: 24px;
    left: 50%;
    transform: translateX(-50%);
    margin: 0;
    padding: 10px 20px;
    border-radius: var(--radius-pill);
    background: #111218c7;
    color: #d6d7de;
    font-size: 15px;
    pointer-events: none;
    animation: hint-out 4s ease both;
  }
  @keyframes hint-out {
    0%, 80% { opacity: 1; }
    100% { opacity: 0; }
  }
  .corner {
    position: absolute;
    z-index: var(--z-overlay);
    margin: 0;
    padding: 8px 14px;
    border-radius: 10px;
    background: #111218c7;
    color: #d6d7de;
    font-size: 14px;
  }
  .toast { right: 24px; bottom: 24px; }
  /* A performance notice: gold like the speed, top centre, never an error. */
  .advice {
    left: 50%;
    top: 24px;
    translate: -50% 0;
    max-width: min(560px, calc(100% - 48px));
    color: var(--gold);
    line-height: 1.4;
  }
  .speed { left: 24px; bottom: 24px; color: var(--gold); }
  .storage { left: 24px; top: 24px; max-width: min(520px, calc(100% - 48px)); color: var(--gold); }
  .sound-button { right: 24px; top: 24px; border: 1px solid var(--border); }
  .cancel { right: 24px; bottom: 24px; border: 1px solid var(--border); }
  /* The only control drawn over the game: it appears when the mouse moves
     and leaves two seconds later (keyboard: Esc; pad: Select + Start). */
  .pause-button {
    position: absolute;
    z-index: var(--z-overlay);
    top: 20px;
    right: 20px;
    width: 52px;
    height: 52px;
    padding: 0;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: #111218c7;
    opacity: 0;
    transition: opacity 0.2s ease;
  }
  .pause-button.shown,
  .pause-button:focus-visible { opacity: 1; }
  .pause-button :global(svg) { width: 22px; height: 22px; }
  .taps {
    position: absolute;
    z-index: var(--z-overlay);
    right: 24px;
    bottom: 72px;
    display: flex;
    gap: 8px;
  }
  .taps button { background: #111218c7; }
</style>
