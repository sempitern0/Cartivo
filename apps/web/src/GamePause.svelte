<script lang="ts">
  import type { Snippet } from "svelte";
  import { onMount } from "svelte";
  import PadNotice from "./PadNotice.svelte";
  import { icons } from "./icons.ts";
  import { playUiCue } from "./ui-sound.ts";
  // The one pause (ADR-024), the same with mouse, keyboard or pad: a menu at
  // the side of the game, which stays behind, blurred and dimmed, with a
  // faint halo of its console's accent. A modal dialog, so Tab and the pad
  // stay in it. A section (Partidas, Controles, Opciones) opens beside the
  // menu; B or Escape closes it, and in the menu they resume the game.
  let {
    title,
    systemName,
    accent,
    busy,
    failed = false,
    savesAvailable,
    view,
    problem,
    hint,
    toast = "",
    saveStatus = "",
    onresume,
    onsave,
    onsaves,
    onoptions,
    oncontrols,
    onexit,
    onback,
    ondiscard,
    section,
  }: {
    title: string;
    systemName: string;
    /** The console's accent (accentOf). */
    accent: string;
    busy: boolean;
    /** The game could not go on: only the way out (and Opciones). */
    failed?: boolean;
    savesAvailable: boolean;
    view: "menu" | "saves" | "options" | "controls";
    /** The player's notice, shown here while the dialog covers the page. */
    problem: string;
    /** One line on how to play this game (its demo or its buttons). */
    hint?: string;
    /** The player's toast and save status: outside the dialog they are inert. */
    toast?: string;
    saveStatus?: string;
    onresume: () => void;
    onsave: () => void;
    onsaves: () => void;
    onoptions: () => void;
    /** This console's buttons and where they are (PauseControls). */
    oncontrols: () => void;
    onexit: () => void;
    /** From a section back to the menu. */
    onback: () => void;
    /** The local save is unconfirmed: leave anyway, losing it. */
    ondiscard?: () => void;
    /** The open section (Partidas, Opciones). */
    section?: Snippet;
  } = $props();
  let dialog: HTMLDialogElement;
  let menu: HTMLElement;
  let gone = false;
  onMount(() => {
    playUiCue("open");
    dialog.showModal();
    // Full screen entered from Opciones goes above the dialog in the top
    // layer: opening it again puts the menu back on top, focus kept.
    const raise = () => {
      if (!dialog.open) return;
      const focused = document.activeElement;
      dialog.close();
      dialog.showModal();
      if (focused instanceof HTMLElement && dialog.contains(focused))
        focused.focus({ preventScroll: true });
    };
    document.addEventListener("fullscreenchange", raise);
    return () => {
      gone = true;
      document.removeEventListener("fullscreenchange", raise);
      dialog.close();
    };
  });
  /**
   * The browser may close a modal dialog by itself (a repeated back gesture
   * on Android): the game is still paused, so the menu comes back.
   */
  function reopen() {
    if (gone || dialog.open) return;
    dialog.showModal();
    menu.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }
  // The pause is still being confirmed when the menu opens (Reanudar is
  // disabled): focus the first button as soon as it can be pressed, once.
  let focused = false;
  $effect(() => {
    if (busy || focused || view !== "menu") return;
    focused = true;
    menu.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  });
  /** Back from a section: the focus returns to the menu entry that opened it. */
  let opener = "";
  $effect(() => {
    if (view !== "menu" || !opener) return;
    const name = opener;
    opener = "";
    menu.querySelector<HTMLButtonElement>(`[data-entry="${name}"]`)?.focus();
  });
  function open(entry: "saves" | "options" | "controls") {
    opener = entry;
    ({ saves: onsaves, controls: oncontrols, options: onoptions })[entry]();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
  bind:this={dialog}
  class="pause"
  style={`--accent: ${accent}`}
  aria-label="En pausa"
  oncancel={(e) => e.preventDefault()}
  onclose={reopen}
  onkeydown={(e) => {
    // Escape, or B (a synthetic Escape): a section closes, the menu resumes.
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    if (view !== "menu") onback();
    else if (!failed) onresume();
  }}
>
  <div class="side" bind:this={menu}>
    <p class="meta">{systemName} · {failed ? "Detenido" : "Pausa"}</p>
    <p class="title">{title}</p>
    {#if problem}<div class="notice" role="alert">{problem}</div>{/if}
    <nav aria-label="Pausa">
      {#if !failed}
        <button
          class="primary"
          aria-label="Reanudar juego"
          disabled={busy}
          onclick={onresume}>{@html icons.play}Reanudar</button
        >
        {#if savesAvailable}
          <button disabled={busy} onclick={onsave}>Guardar partida</button>
          <button
            data-entry="saves"
            aria-pressed={view === "saves"}
            onclick={() => open("saves")}>Cargar partida</button
          >
        {/if}
        <button
          data-entry="controls"
          aria-pressed={view === "controls"}
          onclick={() => open("controls")}>Controles</button
        >
      {/if}
      <button
        data-entry="options"
        aria-pressed={view === "options"}
        onclick={() => open("options")}>Opciones</button
      >
      <button
        aria-label={savesAvailable ? "Guardar y salir" : "Salir"}
        onclick={onexit}>Salir</button
      >
      {#if ondiscard}<button class="discard" onclick={ondiscard}
          >Cerrar descartando los cambios sin guardar</button
        >{/if}
    </nav>
    {#if hint}<p class="hint">{hint}</p>{/if}
  </div>
  {#if view !== "menu" && section}
    <div class="section">{@render section()}</div>
  {/if}
  <p data-testid="save-status" class="visually-hidden" aria-live="polite">
    {saveStatus}
  </p>
  {#if toast}<p class="toast" role="status" data-testid="toast">
      {toast}
    </p>{/if}
  <PadNotice place="pause" />
</dialog>

<style>
  .pause {
    position: fixed;
    inset: 0;
    width: 100%;
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: clamp(24px, 8vh, 96px) clamp(16px, 6vw, 96px);
    border: 0;
    display: flex;
    align-items: flex-start;
    gap: clamp(24px, 4vw, 56px);
    overflow: auto;
    color: var(--text);
    background:
      linear-gradient(90deg, #111218f5 0%, #111218e6 40%, #1112188c 75%),
      radial-gradient(
        ellipse 50% 60% at 80% 50%,
        color-mix(in srgb, var(--accent) 8%, transparent),
        transparent 70%
      );
  }
  .pause::backdrop {
    background: var(--veil);
    backdrop-filter: blur(6px);
  }
  .side {
    flex: none;
    width: min(400px, 100%);
    display: grid;
    gap: 10px;
  }
  .meta {
    margin: 0;
    color: var(--muted);
    font-size: 15px;
  }
  .title {
    margin: 0 0 18px;
    font-size: clamp(28px, 4vw, 42px);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }
  nav {
    display: grid;
    gap: 6px;
  }
  nav button {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 56px;
    padding: 0 22px;
    border: 0;
    border-radius: var(--radius);
    background: transparent;
    text-align: left;
    font-size: 19px;
    font-weight: 500;
  }
  nav button:hover,
  nav button:focus-visible,
  nav button[aria-pressed="true"] {
    background: var(--wash-strong);
  }
  nav button.primary {
    background: var(--text);
    color: var(--on-accent);
    font-weight: 700;
  }
  nav button :global(svg) {
    width: 20px;
    height: 20px;
  }
  nav button.discard {
    color: var(--coral);
    font-size: 15px;
  }
  .notice {
    padding: 12px 16px;
    border: 1px solid var(--coral);
    border-radius: 10px;
    background: #34202a;
    color: var(--text);
    overflow-wrap: anywhere;
  }
  .hint {
    margin: 18px 0 0;
    color: var(--muted);
    font-size: 14px;
    line-height: 1.5;
  }
  .toast {
    position: fixed;
    right: 24px;
    bottom: 24px;
    margin: 0;
    padding: 8px 14px;
    border-radius: 10px;
    background: #111218c7;
    color: #d6d7de;
    font-size: 14px;
  }
  .section {
    flex: 1;
    min-width: 0;
    max-width: 760px;
  }
  .section :global(.panel) {
    margin: 0;
  }
  @media (max-width: 860px) {
    .pause {
      flex-direction: column;
    }
    .section {
      width: 100%;
    }
    .side {
      width: 100%;
    }
  }
</style>
