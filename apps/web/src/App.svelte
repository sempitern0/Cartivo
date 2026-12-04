<script lang="ts">
  import { onMount, tick } from "svelte";
  import Player from "./Player.svelte";
  import SettingsPage, {
    tabFromHash,
    type SettingsTab,
  } from "./SettingsPage.svelte";
  import LibraryPage from "./LibraryPage.svelte";
  import HomePage from "./HomePage.svelte";
  import AddGameDialog, { type AddState } from "./AddGameDialog.svelte";
  import { demo, hasFiles, type GameSource } from "./game-source.ts";
  import { sharedGames, pruneSharedRoms, type GameSort } from "../../../packages/storage/src/library.ts";
  import { resumeIndex } from "../../../packages/storage/src/state-index.ts";
  import { catchUp, hold, onArtProblem, onRecognized } from "./recognizer.ts";
  import GameInfo from "./GameInfo.svelte";
  import { artNotice, displayName } from "./game-name.ts";
  import { chooseResume, type GameCard } from "./library-view.ts";
  import { applyUpdate, install, pwa, startPwa } from "./pwa.svelte.ts";
  import {
    storageHealth,
    type StorageHealth,
  } from "../../../packages/storage/src/persistence.ts";
  import { icons } from "./icons.ts";
  import { startPadNavigation } from "./pad-navigation.svelte.ts";
  import { playUiCue, startUiSound } from "./ui-sound.ts";
  import { ui } from "./input-mode.svelte.ts";
  import { motion } from "./motion.svelte.ts";
  import PadHints from "./PadHints.svelte";
  import {
    acceptFor,
    availableSystems,
    system as findSystem,
    detectGame,
    type GameFiles,
    type SystemInfo,
  } from "../../../packages/runtime/src/systems.ts";
  import "./theme.css";
  import ProfilePicker from "./ProfilePicker.svelte";
  import { profiles } from "./profile.svelte.ts";
  import {
    initials,
    type Profile,
  } from "../../../packages/storage/src/profiles.ts";
  import {
    resolveDisc,
    sheetText,
  } from "../../../packages/storage/src/cue.ts";
  /** Screens without a router: the hash names the page (#ajustes, #juegos). */
  type Page = "inicio" | "ajustes" | "juegos";
  let page = $state<Page>("inicio");
  /** The Ajustes tab the address asks for (#ajustes/sonido, #controles). */
  let settingsTab = $state<SettingsTab>();
  const pageFromHash = (hash: string): Page =>
    hash === "#ajustes" || tabFromHash(hash)
      ? "ajustes"
      : hash === "#juegos"
        ? "juegos"
        : "inicio";
  const consoles = availableSystems();
  // `id` remounts the player when a ROM replaces the current one.
  let game = $state.raw<{
    source: GameSource;
    system: SystemInfo;
    id: number;
    /** «Partidas» on the start screen: open them once the game is loaded. */
    openSaves?: boolean;
  }>();
  let nextGameId = 0;
  /**
   * The control (`data-launch`) that started the game: it gets the focus
   * back when the game ends, so a pad or the keyboard carries on from the
   * same card instead of the top of the page.
   */
  let launcher: string | undefined;
  const startGame = (
    system: SystemInfo,
    source: GameSource = demo,
    openSaves = false,
  ) => {
    if (pwa.applyingUpdate) return;
    openError = "";
    const from = document.activeElement;
    if (!game) launcher = from instanceof HTMLElement ? from.dataset.launch : undefined;
    playUiCue("start");
    game = { source, system, id: ++nextGameId, openSaves };
  };
  async function returnFocus() {
    await tick();
    const control = launcher
      ? document.querySelector<HTMLElement>(
          `[data-launch="${CSS.escape(launcher)}"]`,
        )
      : null;
    (control ?? pageHeading)?.focus({ preventScroll: true });
    control?.scrollIntoView({ block: "nearest" });
  }
  // Local library: remembered games, most recent first.
  let games = $state.raw<GameCard[]>([]);
  let libraryQuery = $state("");
  let libraryFilter = $state("");
  let librarySort = $state<GameSort>("recent");
  let libraryProblem = $state("");
  let libraryLoading = $state(true);
  let storage = $state<StorageHealth>("ok");
  let pruned = false;
  let libraryRequest = 0;
  async function refreshLibrary() {
    const id = profiles.id;
    const request = ++libraryRequest;
    libraryLoading = true;
    try {
      const entries = await sharedGames(id, profiles.all.map((p) => p.id));
      let warning = "";
      const states = await resumeIndex(id).catch((error: unknown) => {
        warning = error instanceof Error
          ? error.message
          : "No se pudieron consultar las partidas. Puedes revisarlas desde Partidas.";
        return undefined;
      });
      if (request !== libraryRequest || profiles.active?.id !== id) return;
      games = entries.map((entry) => {
        const system = findSystem(entry.system);
        const saved = states?.get(entry.hash) ?? [];
        const resume = system ? chooseResume(saved, system) : undefined;
        return { ...entry, resume, stateUnavailable: saved.length > 0 && !resume };
      });
      libraryProblem = warning;
      // Recognition and covers (ADR-025), in the background.
      catchUp(entries);
      if (!pruned) {
        pruned = true;
        void pruneSharedRoms().catch(() => 0);
      }
    } catch {
      if (request === libraryRequest && profiles.active?.id === id)
        libraryProblem = "No se pudo leer la biblioteca. Tus archivos no se han borrado.";
    } finally {
      if (request === libraryRequest) libraryLoading = false;
    }
  }
  const continueGame = (entry: GameCard, system: SystemInfo, openSaves = false) =>
    startGame(
      system,
      { kind: "library", entry, resume: !!entry.resume && !openSaves, resumeState: entry.resume },
      openSaves,
    );
  let fileInput = $state.raw<HTMLInputElement>();
  /** The console «Añadir» was for (a console's row), or any. */
  let pickerSystem = $state.raw<SystemInfo>();
  /** Files opened from the OS while another game was running. */
  let pending = $state.raw<GameFiles<File>>();
  let openError = $state("");
  let dragging = $state(false);
  /** Files that may be for several consoles: the player picks one. */
  let ambiguous = $state.raw<{ files: File[]; options: SystemInfo[] }>();
  /** What the add dialog asks, if anything (ADR-024). */
  const addState = $derived.by((): AddState | undefined => {
    if (game || !profiles.active || page !== "inicio") return undefined;
    if (ambiguous)
      return {
        kind: "ambiguous",
        name: ambiguous.files[0].name,
        size: ambiguous.files.reduce((sum, f) => sum + f.size, 0),
        options: ambiguous.options,
      };
    if (incomplete)
      return {
        kind: "missing",
        file: incomplete.game.file.name,
        tracks: incomplete.missing,
      };
    if (pending) return { kind: "pending", file: pending.file.name };
    return undefined;
  });
  function closeAdd() {
    ambiguous = undefined;
    incomplete = undefined;
    pending = undefined;
  }
  /** The game among the files opened together (a disc may be several). */
  const sourceOf = ({ file, extra }: GameFiles<File>): GameSource =>
    extra.length ? { kind: "file", file, extra } : { kind: "file", file };
  /** A .cue or .m3u opened without the files it names: asked for in the dialog. */
  let incomplete = $state.raw<{ game: GameFiles<File>; missing: string[] }>();
  /** The next pick adds tracks to `incomplete` instead of replacing it. */
  let addingTracks = false;
  /** The files a .cue or .m3u names that were not opened with it (tiny reads). */
  async function missingTracks({ file, extra }: GameFiles<File>) {
    if (!/\.(cue|m3u)$/i.test(file.name)) return [];
    try {
      return (await resolveDisc(file, extra, (f) => sheetText(f.name, f))).missing;
    } catch {
      return []; // unreadable or not a sheet: the Worker reports it
    }
  }
  /**
   * Detects the console by the files, always; a console's «Añadir» (or a
   * choice in the dialog) only settles a file two consoles could read.
   */
  async function openFiles(files: readonly File[], preferred?: SystemInfo) {
    ambiguous = undefined;
    const detected = detectGame(files, preferred);
    if (detected?.ambiguous) {
      openError = "";
      ambiguous = { files: [...files], options: detected.ambiguous };
      return;
    }
    const found = detected?.found;
    if (!found) {
      openError = `No se reconoce «${files.map((f) => f.name).join("», «")}». Formatos admitidos: ${acceptFor(consoles)}.`;
      return;
    }
    const missing = await missingTracks(found);
    incomplete = missing.length ? { game: found, missing } : undefined;
    if (incomplete) {
      openError = "";
      return;
    }
    // One active game: never replace a running session without the player
    // closing it first (its SRAM flush is confirmed on close). Before a
    // profile is picked, the files wait in the add dialog.
    if (game || !profiles.active) pending = found;
    else {
      pending = undefined;
      startGame(found.system, sourceOf(found));
    }
  }
  /** «Añadir»: the system's file picker, for one console or for any. */
  function pick(system?: SystemInfo) {
    pickerSystem = system;
    if (!fileInput) return;
    // Any game can be chosen from any «Añadir»: it goes to its console's row.
    fileInput.accept = acceptFor(consoles);
    fileInput.multiple = true;
    fileInput.click();
  }
  function pickTracks() {
    if (!incomplete) return;
    addingTracks = true;
    pick(incomplete.game.system);
  }
  function chooseGame(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = "";
    const adding = addingTracks ? incomplete : undefined;
    addingTracks = false;
    if (!files.length) return;
    if (adding)
      void openFiles(
        [adding.game.file, ...adding.game.extra, ...files],
        adding.game.system,
      );
    else void openFiles(files, pickerSystem);
  }
  // Window-level so a dropped file never makes the browser navigate away
  // from the app (which would end an active session without its flush).
  function dragOver(e: DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    // Who plays is chosen first: a ROM dropped on «¿Quién juega?» waits.
    dragging = !game && !!profiles.active;
  }
  function drop(e: DragEvent) {
    dragging = false;
    if (!hasFiles(e) || e.defaultPrevented) return;
    e.preventDefault();
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (!files.length || game || !profiles.active) return;
    // Its errors are said on Inicio, where the game would have started.
    if (page !== "inicio") {
      history.pushState(null, "", home);
      void showPage();
    }
    void openFiles(files);
  }
  /**
   * `#demo/<console>` starts that console's original demo ROM. The demos left
   * the interface; this hidden entry keeps them for tests and diagnosis.
   */
  function startDemoFromHash() {
    const id = /^#demo\/([\w-]+)$/.exec(location.hash)?.[1];
    if (!id) return false;
    history.replaceState(null, "", location.pathname + location.search);
    const found = consoles.find((item) => item.id === id && item.demo);
    if (found && profiles.active && !game) startGame(found);
    return true;
  }
  let pageHeading = $state.raw<HTMLHeadingElement>();
  async function showPage() {
    if (startDemoFromHash()) {
      page = "inicio";
      return;
    }
    page = pageFromHash(location.hash);
    settingsTab = tabFromHash(location.hash);
    await tick();
    pageHeading?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  /** The app's root: "/" or the sub-path it is deployed under. */
  const home = import.meta.env.BASE_URL;
  /** The logo returns to the start without reloading (a running game stays). */
  /** Who plays this visit (ADR-016): their library, saves and controls. */
  function chooseProfile(profile: Profile) {
    profiles.choose(profile);
    games = [];
    libraryQuery = "";
    libraryFilter = "";
    libraryProblem = "";
    void refreshLibrary();
    void showPage();
  }
  function switchProfile() {
    ++libraryRequest;
    profiles.choose(undefined);
    games = [];
    libraryProblem = "";
  }
  function goHome(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0)
      return;
    event.preventDefault();
    if (location.pathname !== home || location.hash)
      history.pushState(null, "", home);
    void showPage();
  }
  // `data-ui` picks the presentation (modo consola); `data-input` the focus
  // ring of the device actually in use.
  $effect(() => {
    if (openError) playUiCue("error");
  });
  $effect(() => {
    const root = document.documentElement;
    root.dataset.ui = ui.current;
    root.dataset.input = ui.lastDevice;
    root.dataset.motion = motion.reduced ? "reduce" : "full";
  });
  type LaunchParams = { files: readonly FileSystemFileHandle[] };
  type LaunchQueue = {
    setConsumer: (consumer: (params: LaunchParams) => void) => void;
  };
  // Nothing competes with a running game; recognised games refresh the list.
  $effect(() => hold(!!game));
  /** «Información» of a game (ADR-025), by hash, so it follows list refreshes. */
  let infoHash = $state<string>();
  const infoGame = $derived.by(() => {
    const entry = games.find((g) => g.hash === infoHash);
    const system = entry && findSystem(entry.system);
    return entry && system && !game ? { entry, system } : undefined;
  });
  /** One general notice per visit when covers cannot be fetched. */
  let artProblem = $state("");
  let artProblemShown = false;
  onMount(() =>
    onArtProblem((problem) => {
      if (artProblemShown) return;
      artProblemShown = true;
      artProblem = artNotice(problem);
    }),
  );
  let refreshTimer = 0;
  /** «Reconocido: …», said once when a game added is first looked up. */
  let recognizedNote = $state("");
  onMount(() =>
    onRecognized((_hash, info, first) => {
      if (first)
        recognizedNote =
          info.status === "recognized"
            ? `Reconocido: ${displayName({ name: info.fileName, info }).title}`
            : info.status === "compressed"
              ? `${info.fileName}: formato comprimido, aún no se puede reconocer.`
              : `No reconocido: ${info.fileName}`;
      clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        if (profiles.active) void refreshLibrary();
      }, 300);
    }),
  );
  onMount(() => {
    startPwa();
    void storageHealth().then((health) => (storage = health));
    if (profiles.active) void refreshLibrary();
    // "Open with Cartivo" from the operating system (installed PWA).
    const queue = (window as Window & { launchQueue?: LaunchQueue })
      .launchQueue;
    queue?.setConsumer(async ({ files }) => {
      if (files.length)
        void openFiles(await Promise.all(files.map((h) => h.getFile())));
    });
    void showPage();
    const sync = () => void showPage();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    const stopPad = startPadNavigation();
    const stopSound = startUiSound();
    return () => {
      stopPad();
      stopSound();
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  });
</script>

<svelte:window
  ondragover={dragOver}
  ondragleave={(e) => {
    if (!e.relatedTarget) dragging = false;
  }}
  ondrop={drop}
/>
<svelte:head
  ><meta
    name="description"
    content="Tu colección retro, sin complicaciones."
  /></svelte:head
>
<main>
  <header>
    <a class="brand" href={home} onclick={goHome} aria-label="Cartivo, inicio"
      >cartivo<span class="palette" aria-hidden="true"
        ><i></i><i></i><i></i><i></i></span
      ></a
    >
    <nav aria-label="Principal">
      {#if profiles.active && !game}
        <a
          class="nav-link"
          href="#juegos"
          aria-current={page === "juegos" ? "page" : undefined}>Juegos</a
        >
      {/if}
      <span class="spacer"></span>
      {#if pwa.canInstall && !pwa.installed}
        <button class="install" onclick={() => void install()}
          >Instalar app</button
        >
      {/if}
      {#if profiles.active && !game && ui.current !== "pad"}
        <button class="add-game" onclick={() => pick()}
          >{@html icons.cartridge}<span>Añadir juego</span></button
        >
      {/if}
      {#if profiles.active || game}<a
          class="icon-button"
          href="#ajustes"
          aria-label="Ajustes"
          title="Ajustes"
          aria-current={page === "ajustes" ? "page" : undefined}
          >{@html icons.gear}</a
        >{/if}
      {#if profiles.active && !game}<button
          class="profile-chip"
          data-pad-back={page === "inicio" ? "" : undefined}
          style={`--color: var(--profile-${profiles.active.color})`}
          aria-label={`Perfil: ${profiles.active.name}. Cambiar de perfil`}
          title="Cambiar de perfil"
          onclick={switchProfile}
          ><span class="chip-avatar" aria-hidden="true"
            >{initials(profiles.active.name)}</span
          ></button
        >{/if}
    </nav>
  </header>
  <!-- Notices about covers float in a corner: the page never jumps for them. -->
  {#if profiles.active && !game && (recognizedNote || artProblem)}<div class="notices">
      {#if recognizedNote}<p
          class="notice"
          class:warn={!recognizedNote.startsWith("Reconocido")}
          role="status"
        >
          {@html recognizedNote.startsWith("Reconocido") ? icons.check : icons.info}<span>{recognizedNote}</span><button
            class="icon-button"
            aria-label="Cerrar aviso"
            onclick={() => (recognizedNote = "")}>{@html icons.close}</button
          >
        </p>{/if}
      {#if artProblem}<p class="notice warn" role="status">
          {@html icons.info}<span>{artProblem}</span><button
            class="icon-button"
            aria-label="Cerrar aviso"
            onclick={() => (artProblem = "")}>{@html icons.close}</button
          >
        </p>{/if}
    </div>{/if}
  <GameInfo
    game={infoGame}
    onplay={(entry, system) => {
      infoHash = undefined;
      continueGame(entry, system);
    }}
    onsaves={(entry, system) => {
      infoHash = undefined;
      continueGame(entry, system, true);
    }}
    onclose={() => (infoHash = undefined)}
  />
  {#if libraryProblem && profiles.active && !game}<p class="storage-note" role="status">{libraryProblem} <button onclick={refreshLibrary}>Reintentar</button></p>{/if}
  {#if !game && !profiles.active}
    <ProfilePicker onchoose={chooseProfile} />
  {:else if page === "ajustes"}
    <section class="controls-page">
      <div class="page-head">
        <a
          class="back icon-button"
          href="#inicio"
          data-pad-back
          aria-label={game ? "Volver al juego" : "Volver al inicio"}
          title={game ? "Volver al juego" : "Volver al inicio"}
          >{@html icons.back}</a
        >
        <div class="titles">
          <h1 bind:this={pageHeading} tabindex="-1">Ajustes</h1>
        </div>
      </div>
      <SettingsPage inGame={!!game} tab={settingsTab} />
    </section>
  {:else if page === "juegos" && !game}
    <section class="games-page">
      <div class="page-head">
        <a
          class="back icon-button"
          href="#inicio"
          data-pad-back
          aria-label="Volver al inicio"
          title="Volver al inicio">{@html icons.back}</a
        >
        <div class="titles">
          <h1 bind:this={pageHeading} tabindex="-1">Juegos</h1>
        </div>
      </div>
      <LibraryPage
        loading={libraryLoading}
        bind:query={libraryQuery}
        bind:systemFilter={libraryFilter}
        bind:sort={librarySort}
        {games}
        oncontinue={continueGame}
        oninfo={(entry) => (infoHash = entry.hash)}
        onchange={refreshLibrary}
      />
    </section>
  {:else if !game}
    <section class="welcome">
      <h1 id="inicio" class="visually-hidden" bind:this={pageHeading} tabindex="-1">
        Inicio
      </h1>
      {#if pwa.updateReady}
        <div class="update" role="status">
          Nueva versión de Cartivo lista.
          <button onclick={applyUpdate} disabled={pwa.applyingUpdate}>
            {pwa.applyingUpdate ? "Actualizando…" : "Actualizar ahora"}
          </button>
          {#if pwa.updateProblem}<p>{pwa.updateProblem}</p>{/if}
        </div>
      {/if}
      {#if storage !== "ok"}<p class="storage-note" role="status">
          {storage === "none"
            ? "Este navegador no permite guardar: puedes jugar, pero el progreso no se conservará."
            : "Este navegador no guarda copias de tus juegos (ventana privada o almacenamiento restringido): «Continuar» no estará disponible y tus partidas podrían borrarse al cerrarlo."}
        </p>{/if}
      {#if openError}<p class="open-error" role="alert">{openError}</p>{/if}
      <HomePage
        games={games}
        loading={libraryLoading}
        padMode={ui.current === "pad"}
        oncontinue={(entry, system) => continueGame(entry, system)}
        onsaves={(entry, system) => continueGame(entry, system, true)}
        oninfo={(entry) => (infoHash = entry.hash)}
        onadd={pick}
      />
    </section>
  {/if}
  {#if !game}<input
      bind:this={fileInput}
      type="file"
      accept={acceptFor(consoles)}
      multiple
      onchange={chooseGame}
      hidden
    />{/if}
  <AddGameDialog
    state={addState}
    onchoose={(system) => {
      const files = ambiguous?.files ?? [];
      ambiguous = undefined;
      void openFiles(files, system);
    }}
    onpicktracks={pickTracks}
    onplay={() => {
      const waiting = pending;
      pending = undefined;
      if (waiting) startGame(waiting.system, sourceOf(waiting));
    }}
    onclose={closeAdd}
  />
  {#if game}<div hidden={page === "ajustes"}>
      {#key game.id}
        <Player
          system={game.system}
          source={game.source}
          openSaves={game.openSaves}
          visible={page !== "ajustes"}
          canRemember={storage === "ok"}
          autostart
          onclose={() => {
            game = undefined;
            void refreshLibrary();
            void returnFocus();
          }}
        />
      {/key}
    </div>{/if}
  {#if ui.current === "pad"}<PadHints
      home={!game && !!profiles.active && page === "inicio"}
    />{/if}
  {#if dragging}<div class="drop-overlay" aria-hidden="true">
      <div class="drop-frame">
        {@html icons.cartridge}
        <p>Suelta para jugar</p>
      </div>
    </div>{/if}
</main>

<style>
  main {
    max-width: 1440px;
    margin: auto;
    /* The notch and rounded corners of phones stay clear (viewport-fit). */
    padding: max(32px, env(safe-area-inset-top))
      max(40px, env(safe-area-inset-right)) 48px
      max(40px, env(safe-area-inset-left));
  }
  header {
    position: relative;
    z-index: var(--z-raised);
    display: flex;
    align-items: center;
    gap: 36px;
  }
  nav {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px 24px;
    flex-wrap: wrap;
  }
  .spacer {
    flex: 1;
  }
  /* Header tools are quiet; «Añadir juego» is the one action with a label. */
  nav > .icon-button {
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
  }
  nav > .icon-button:hover,
  nav > .icon-button[aria-current="page"] {
    background: var(--wash);
    color: var(--text);
  }
  nav > .icon-button :global(svg) {
    width: 22px;
    height: 22px;
  }
  .add-game {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 20px 0 14px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--text);
    color: var(--on-accent);
    font-weight: 650;
  }
  .add-game:hover {
    background: #fff;
  }
  .add-game :global(svg) {
    width: 24px;
    height: 24px;
    stroke-width: 2;
  }
  .notices {
    position: fixed;
    z-index: var(--z-notice);
    left: 24px;
    bottom: 24px;
    display: grid;
    gap: 10px;
    max-width: min(420px, calc(100vw - 48px));
  }
  .notice {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0;
    padding: 10px 8px 10px 16px;
    border-radius: var(--radius-m);
    background: #1f222dee;
    box-shadow: var(--shadow-float);
    backdrop-filter: blur(8px);
    font-size: 15px;
  }
  .notice > :global(svg) {
    flex: none;
    width: 20px;
    height: 20px;
    color: var(--teal);
  }
  .notice.warn > :global(svg) {
    color: var(--gold);
  }
  .notice span {
    flex: 1;
  }
  .notice .icon-button {
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--muted);
  }
  .nav-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--muted);
    text-decoration: none;
    font-size: 16px;
  }
  .nav-link:hover,
  .nav-link[aria-current="page"] {
    color: var(--text);
  }
  .nav-link[aria-current="page"] {
    font-weight: 650;
  }
  .brand {
    color: var(--text);
    text-decoration: none;
    border-radius: var(--radius-s);
    font-size: 30px;
    font-weight: 760;
    letter-spacing: -1px;
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .palette {
    display: flex;
    gap: 4px;
  }
  .palette i {
    width: 6px;
    height: 20px;
    border-radius: 3px;
    background: var(--coral);
  }
  .palette i:nth-child(2) {
    background: var(--blue);
  }
  .palette i:nth-child(3) {
    background: var(--teal);
  }
  .palette i:nth-child(4) {
    background: var(--gold);
  }
  .titles {
    text-align: center;
  }
  h1 {
    font-size: clamp(38px, 6vw, 68px);
    font-weight: 780;
    letter-spacing: -0.035em;
    line-height: 1.05;
    margin: 14px 0 0;
  }
  h1:focus {
    outline: none;
  }
  .welcome {
    padding: 8px 0 24px;
  }
  .profile-chip {
    display: grid;
    place-items: center;
    min-width: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    transition:
      border-color 0.2s ease,
      background 0.2s ease,
      transform 0.2s ease;
  }
  .profile-chip:hover .chip-avatar {
    transform: scale(1.08);
  }
  .chip-avatar {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background:
      radial-gradient(120% 120% at 20% 10%, #ffffff40, transparent 55%),
      var(--color);
    color: var(--on-accent);
    font-size: 15px;
    font-weight: 750;
    transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .storage-note {
    margin: 24px auto 0;
    max-width: 640px;
    text-align: center;
    color: var(--gold);
  }
  .open-error {
    margin: 24px auto 0;
    max-width: 640px;
    padding: 12px 16px;
    border: 1px solid var(--coral);
    border-radius: 10px;
    background: #34202a;
    text-align: center;
  }
  .update {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    flex-wrap: wrap;
    margin: 28px 0 0;
    color: var(--muted);
    font-size: 14px;
  }
  .update button,
  .install {
    min-height: 36px;
    padding: 6px 14px;
    font-size: 14px;
  }
  .install {
    border-color: var(--teal);
    color: var(--teal);
    background: transparent;
  }
  .controls-page,
  .games-page {
    padding: 40px 0 24px;
  }
  /* Ajustes reads at a comfortable width; Juegos uses the whole page. */
  .controls-page {
    max-width: 1040px;
    margin-inline: auto;
  }
  /* Juegos and Ajustes: back arrow and a left-aligned title, one line,
     lined up with the content under it. */
  .page-head {
    display: flex;
    align-items: center;
    gap: 16px;
    margin: 8px 0 32px;
  }
  .page-head .titles {
    text-align: left;
  }
  .page-head h1 {
    margin: 0;
    font-size: clamp(32px, 4vw, 44px);
    letter-spacing: -0.03em;
  }
  .back {
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 50%;
    background: #ffffff0d;
    color: var(--text);
  }
  /* Movement (docs/DESIGN.md): short view entrances and answers to what the
     user does; theme.css turns all of it off under prefers-reduced-motion. */
  .welcome,
  .controls-page,
  .games-page {
    animation: view-enter 320ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  /* Dropping a file anywhere on the start screen opens it. */
  /* A ROM dragged over the window: the whole screen is the target. */
  .drop-overlay {
    position: fixed;
    z-index: var(--z-modal);
    inset: 0;
    display: grid;
    padding: 24px;
    background: color-mix(in srgb, var(--bg) 78%, transparent);
    backdrop-filter: blur(6px);
    pointer-events: none;
    animation: appear var(--dur) var(--ease-out) both;
  }
  .drop-frame {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 16px;
    border: 3px dashed var(--blue);
    border-radius: var(--card-radius);
    background: color-mix(in srgb, var(--blue) 8%, transparent);
    color: var(--blue);
  }
  .drop-frame :global(svg) {
    width: 88px;
    height: 88px;
    stroke-width: 1.5;
  }
  .drop-frame p {
    margin: 0;
    color: var(--text);
    font-size: 28px;
    font-weight: 700;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  .open-error {
    animation: nudge 360ms ease both;
  }
  .back {
    transition:
      transform 0.2s ease,
      border-color 0.2s ease;
  }
  .back:hover {
    transform: translateX(-3px);
    background: #ffffff1a;
  }
  @keyframes view-enter {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
  @keyframes nudge {
    0% {
      opacity: 0;
      transform: translateX(0);
    }
    30% {
      opacity: 1;
      transform: translateX(-6px);
    }
    60% {
      transform: translateX(4px);
    }
    100% {
      transform: none;
    }
  }
  @media (max-width: 640px) {
    .welcome {
      padding-top: 4px;
    }
    main {
      padding: max(20px, env(safe-area-inset-top))
        max(16px, env(safe-area-inset-right)) 32px
        max(16px, env(safe-area-inset-left));
    }
    /* The logo on its own row; the sections and tools on one row under it,
       «Añadir juego» as its icon (its name stays for screen readers). */
    header {
      flex-wrap: wrap;
      gap: 8px;
    }
    nav {
      flex: 1 1 100%;
      flex-wrap: nowrap;
      gap: 4px;
    }
    .nav-link {
      padding: 0 6px;
    }

    nav > .icon-button,
    .add-game {
      flex: none;
    }
    .add-game {
      width: 44px;
      height: 44px;
      min-height: 44px;
      padding: 0;
      justify-content: center;
    }
    .add-game span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  :global(:root[data-ui="pad"]) main { padding-bottom: 96px; }
  :global(:root[data-ui="pad"]) .notices { bottom: 96px; }
</style>
