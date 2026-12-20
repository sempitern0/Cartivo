<script lang="ts">
  // What the player draws over a running game: the controls that appear when
  // the mouse moves, the hint of the first seconds and the short notices.
  // The pause menu is GamePause; nothing here is needed to play.
  import { icons } from "./icons.ts";
  import PadNotice from "./PadNotice.svelte";
  import { pads } from "./pads.svelte.ts";
  import { padButtonLabel, padFamily } from "../../../packages/input/src/pad-labels.ts";
  import type { GameNotices } from "./game-notices.svelte.ts";
  import { ui } from "./input-mode.svelte.ts";
  let {
    running,
    paused,
    notices,
    speed,
    tapButtons,
    silent,
    noStorage,
    onpause,
    onswap,
    ontap,
    onsound,
  }: {
    running: boolean;
    /** The pause is open: it shows its own notices. */
    paused: boolean;
    notices: GameNotices;
    /** Percent of the game's speed, when below it. */
    speed?: number;
    tapButtons: boolean;
    /** The browser did not let the sound start. */
    silent: boolean;
    noStorage: string;
    onpause: () => void;
    /** Two screens with one larger: swaps them. */
    onswap?: () => void;
    ontap: (action: "start" | "select") => void;
    onsound: () => void;
  } = $props();
  /** «Create + Options», as the pad prints them. */
  const pauseButtons = $derived.by(() => {
    const family = padFamily(pads.list[0]?.id ?? "");
    const name = (index: number) =>
      padButtonLabel({ kind: "button", index }, family);
    return `${name(8)} + ${name(9)}`;
  });
</script>

{#if running}
  {#if notices.hint}<p class="game-hint" role="status">
      {ui.current === "pad" ? pauseButtons : "Esc"} para pausar
    </p>{/if}
  {#if speed !== undefined}<p
      class="corner speed"
      data-testid="game-speed"
      title="Este dispositivo no alcanza la velocidad del juego: va a cámara lenta en vez de pausarse."
    >
      Velocidad {speed} %
    </p>{/if}
  <button
    class="round pause-button"
    class:shown={notices.near}
    aria-label="Pausar juego"
    onclick={onpause}
    onfocus={notices.reveal}>{@html icons.pause}</button
  >
  {#if onswap}<button
      class="round swap-button"
      class:shown={notices.near}
      aria-label="Cambiar pantallas"
      onclick={onswap}
      onfocus={notices.reveal}>{@html icons.swap}</button
    >{/if}
  {#if tapButtons}<div class="taps">
      <button onclick={() => ontap("select")}>Select · Q</button>
      <button onclick={() => ontap("start")}>Start · Enter</button>
    </div>{/if}
  {#if silent}<button class="corner sound-button" onclick={onsound}
      >Activar sonido</button
    >{/if}
{/if}
{#if noStorage && !paused}<p class="corner storage" role="status">
    {noStorage}
  </p>{/if}
{#if notices.advice && !paused}<p class="advice corner" role="status">
    {notices.advice}
  </p>{/if}
{#if notices.toast && !paused}<p class="toast corner" role="status" data-testid="toast">
    {notices.toast}
  </p>{/if}

{#if !paused}<PadNotice place="game" />{/if}

<style>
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
  /* The only controls drawn over the game: they appear when the mouse moves
     and leave two seconds later (keyboard: Esc; pad: Select + Start). */
  .round {
    position: absolute;
    z-index: var(--z-overlay);
    top: 20px;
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
  .pause-button { right: 20px; }
  .swap-button { right: 84px; }
  .round.shown,
  .round:focus-visible { opacity: 1; }
  .round :global(svg) { width: 22px; height: 22px; }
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
