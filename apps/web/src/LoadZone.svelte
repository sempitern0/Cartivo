<script lang="ts">
  // Where a game goes in (DESIGN.md): click for the file picker, or drop a
  // ROM anywhere on the screen. Big when the library is empty, a strip under
  // the last game otherwise. The pad's state rides along: load, connect, play.
  import { icons } from "./icons.ts";
  import { pads } from "./pads.svelte.ts";

  let {
    compact = false,
    padMode = false,
    onadd,
  }: { compact?: boolean; padMode?: boolean; onadd: () => void } = $props();
</script>

<section class="zone" class:compact aria-label="Cargar un juego">
  {#if padMode}
    <div class="target" aria-hidden="true">
      <span class="art">{@html icons.cartridge}</span>
    </div>
    <p class="first">Añade tu primer juego con el teclado o el ratón</p>
  {:else}
    <button class="target" onclick={() => onadd()}>
      <span class="art" aria-hidden="true">{@html icons.cartridge}</span>
      <span class="words">
        <!-- A touch screen has nothing to drag from: it says «toca». -->
        <strong class="pointer">Arrastra tu juego aquí</strong>
        <span class="or pointer">o haz clic para elegirlo</span>
        <strong class="touch">Toca para elegir tu juego</strong>
      </span>
    </button>
  {/if}
  <p class="pad" class:ready={pads.name} role="status">
    {@html icons.gamepad}{pads.name
      ? `Mando conectado: ${pads.name}. Listo para jugar.`
      : "Pulsa un botón del mando para usarlo, o juega con el teclado."}
  </p>
</section>

<style>
  .zone {
    display: grid;
    justify-items: center;
    gap: 14px;
    margin: 32px 0 40px;
  }
  .target {
    display: grid;
    justify-items: center;
    gap: 18px;
    width: 100%;
    max-width: 760px;
    min-height: 300px;
    place-content: center;
    padding: 40px 24px;
    border: 2px dashed var(--border-strong);
    border-radius: var(--card-radius);
    background:
      radial-gradient(
        ellipse 60% 70% at 50% 40%,
        color-mix(in srgb, var(--blue) 10%, transparent),
        transparent 75%
      ),
      var(--surface-2);
    color: var(--text);
    text-align: center;
  }
  button.target:not(:disabled):active {
    transform: scale(0.99);
  }
  @media (hover: hover) {
    button.target:hover {
      border-color: var(--blue);
    }
    button.target:hover .art {
      translate: 0 4px;
    }
  }
  .art {
    display: grid;
    place-items: center;
    width: 96px;
    height: 96px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--blue) 16%, transparent);
    color: var(--blue);
    transition: translate var(--dur) var(--ease-out);
  }
  .art :global(svg) {
    width: 52px;
    height: 52px;
    stroke-width: 1.6;
  }
  .words {
    display: grid;
    gap: 6px;
  }
  strong {
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .or,
  .first {
    color: var(--muted);
    font-size: 16px;
  }
  .first {
    margin: 0;
  }
  .pad {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    color: var(--muted);
    font-size: 14px;
  }
  .pad.ready {
    color: var(--teal);
  }
  /* With a library: one low strip under the last game. */
  .compact {
    margin-top: 8px;
    grid-template-columns: 1fr auto;
    align-items: center;
    justify-items: stretch;
    max-width: none;
  }
  .compact .target {
    grid-auto-flow: column;
    justify-content: start;
    gap: 16px;
    max-width: none;
    min-height: 0;
    padding: 14px 20px;
    text-align: left;
    background: var(--surface-2);
  }
  .compact .art {
    width: 52px;
    height: 52px;
  }
  .compact .art :global(svg) {
    width: 28px;
    height: 28px;
  }
  .compact strong {
    font-size: 18px;
  }
  .compact .or {
    font-size: 14px;
  }
  .touch {
    display: none;
  }
  @media (hover: none) and (pointer: coarse) {
    .pointer {
      display: none;
    }
    .touch {
      display: block;
    }
  }
  @media (max-width: 640px) {
    .target {
      min-height: 240px;
    }
    strong {
      font-size: 22px;
    }
    .compact {
      grid-template-columns: 1fr;
    }
  }
</style>
