<script lang="ts">
  // Modo consola: what the pad's buttons do on this screen, always at the
  // bottom, with the names that pad prints. Hidden while a game runs (the
  // picture is the game's).
  import PadButton from "./PadButton.svelte";
  import { pads } from "./pads.svelte.ts";
  import { padFamily } from "../../../packages/input/src/pad-labels.ts";
  let { home = false }: { home?: boolean } = $props();
  const family = $derived(padFamily(pads.list[0]?.id ?? ""));
</script>

{#snippet button(index: number)}<PadButton
    binding={{ kind: "button", index }}
    {family}
  />{/snippet}

<p class="pad-hints" aria-hidden="true">
  {#if home}
    <span>{@render button(0)} Jugar</span>
    <span>{@render button(3)} Información</span>
    <span>{@render button(1)} Perfiles</span>
  {:else}
    <span>{@render button(0)} Aceptar</span>
    <span>{@render button(1)} Volver</span>
    <span>{@render button(8)} + {@render button(9)} Pausa</span>
  {/if}
</p>

<style>
  .pad-hints {
    position: fixed;
    inset: auto 0 0;
    z-index: 5;
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 8px 28px;
    margin: 0;
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
    background: #111218e6;
    border-top: 1px solid var(--border);
    font-size: 15px;
    color: var(--muted);
    /* A legend, never a target: it must not cover what the mouse clicks. */
    pointer-events: none;
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  :global(:root:has(.player.playing)) .pad-hints {
    display: none;
  }
</style>
