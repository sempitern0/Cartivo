<script lang="ts">
  import type { Snippet } from "svelte";
  import { onMount } from "svelte";
  import { icons } from "./icons.ts";
  import DisplayOptions from "./DisplayOptions.svelte";
  import {
    defaultDisplay,
    type DisplayPreferences,
    type PictureOptions,
  } from "../../../packages/media/src/display-preferences.ts";
  import type {
    AspectMode,
    ScaleMode,
    VideoDescriptor,
  } from "../../../packages/media/src/display-scaler.ts";
  import type { RenderChoice } from "../../../packages/runtime/src/render-scale.ts";
  import type { DiscTrayState } from "../../../packages/runtime/src/protocol.ts";
  // «Opciones» of the pause (ADR-024): everything that used to sit in the
  // player's bars, in one place. Nothing is lost; nothing is on screen while
  // playing.
  let {
    video,
    scaleMode,
    aspectMode,
    smooth,
    resolution,
    autoScale,
    picture,
    fallback,
    note,
    busy,
    audioReady,
    muted,
    fullscreen,
    fullscreenAvailable,
    tapButtons,
    discs,
    failed = false,
    ondisplay,
    onmute,
    onsound,
    onfullscreen,
    ontapbuttons,
    ondisc,
    onreset,
    onclose,
    children,
  }: {
    video: VideoDescriptor;
    scaleMode: ScaleMode;
    aspectMode: AspectMode;
    smooth: boolean;
    resolution?: RenderChoice;
    autoScale?: number;
    picture?: PictureOptions;
    fallback: boolean;
    note: string;
    busy: boolean;
    /** The browser let the game's sound start. */
    audioReady: boolean;
    muted: boolean;
    fullscreen: boolean;
    fullscreenAvailable: boolean;
    /** Select and Start drawn over the game, for mouse-only players. */
    tapButtons: boolean;
    discs?: DiscTrayState;
    failed?: boolean;
    ondisplay: (patch: Partial<DisplayPreferences>) => void;
    onmute: () => void;
    onsound: () => void;
    onfullscreen: () => void;
    ontapbuttons: () => void;
    ondisc: (index: number) => void;
    onreset: () => void;
    onclose: () => void;
    /** Battery copies, the core and its performance. */
    children?: Snippet;
  } = $props();
  let panel = $state.raw<HTMLElement>();
  onMount(() => {
    panel?.querySelector<HTMLElement>("button, input")?.focus({
      preventScroll: true,
    });
  });
</script>

<section class="panel options card" aria-labelledby="options-title" bind:this={panel}>
  <header>
    <h2 id="options-title">Opciones</h2>
    <button
      class="close icon-button"
      aria-label="Cerrar opciones"
      onclick={onclose}>{@html icons.close}</button
    >
  </header>

  <div class="quick">
    {#if audioReady}
      <button aria-pressed={muted} onclick={onmute}
        >{muted ? "Activar sonido del juego" : "Silenciar"}</button
      >
    {:else}
      <button onclick={onsound}>Activar sonido</button>
    {/if}
    {#if fullscreenAvailable}
      <button aria-pressed={fullscreen} onclick={onfullscreen}
        >{fullscreen ? "Salir de pantalla completa" : "Pantalla completa"}</button
      >
    {/if}
    <button aria-pressed={tapButtons} onclick={ontapbuttons}
      >Botones Select y Start en pantalla</button
    >
    <a class="button" href="#controles">Controles</a>
    {#if !failed}
      <button disabled={busy} onclick={onreset}>Reiniciar consola</button>
    {/if}
  </div>

  {#if discs && discs.names.length > 1}
    <fieldset class="discs">
      <legend>Disco en la bandeja</legend>
      {#each discs.names as name, index (index)}
        <button
          aria-pressed={index === discs.current}
          disabled={busy || index === discs.current}
          onclick={() => ondisc(index)}
          ><strong>Disco {index + 1}</strong> <small>{name}</small></button
        >
      {/each}
    </fieldset>
  {/if}

  <h3>Pantalla</h3>
  <DisplayOptions
    {video}
    {scaleMode}
    {aspectMode}
    {smooth}
    {resolution}
    {autoScale}
    {picture}
    name="graphics"
    onchange={ondisplay}
  />
  <p class="note" aria-live="polite">
    {fallback
      ? "Ese escalado no cabe en esta ventana: se usa Ajustar hasta que haya espacio."
      : note}
  </p>
  <button
    onclick={() => ondisplay({ ...defaultDisplay })}
    disabled={scaleMode === defaultDisplay.scale &&
      aspectMode === defaultDisplay.aspect &&
      smooth === defaultDisplay.smooth &&
      resolution === defaultDisplay.resolution &&
      (!picture ||
        (picture.dithering === defaultDisplay.dithering &&
          picture.internalScale === defaultDisplay.internalScale))}
    >Restablecer pantalla</button
  >

  {@render children?.()}
</section>

<style>
  .options {
    display: grid;
    gap: 14px;
    max-height: calc(100dvh - 2 * clamp(24px, 8vh, 96px));
    overflow: auto;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2,
  h3 {
    margin: 0;
  }
  h3 {
    margin-top: 10px;
    font-size: 16px;
    color: var(--muted);
  }
  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .quick .button {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 18px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    text-decoration: none;
  }
  [aria-pressed="true"] {
    border-color: var(--blue);
  }
  .discs {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .discs legend {
    margin-bottom: 6px;
    color: var(--muted);
    font-size: 14px;
  }
  .discs button {
    text-align: left;
  }
  .discs small {
    color: var(--muted);
  }
  .note {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
  }
</style>
