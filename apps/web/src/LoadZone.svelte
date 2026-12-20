<script lang="ts">
  // Where the first game goes in (DESIGN.md): click for the file picker, or
  // drop a ROM anywhere on the screen. Once there are games, «Añadir juego»
  // in the header and dropping do the same. The pad's state rides along:
  // load, connect, play.
  import { icons } from "./icons.ts";
  import { pads } from "./pads.svelte.ts";
  import { padName } from "../../../packages/input/src/pad-name.ts";

  let { padMode = false, onadd }: { padMode?: boolean; onadd: () => void } =
    $props();
  const pad = $derived(pads.list[0]);
</script>

<section class="zone" aria-label="Cargar un juego">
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
  <p class="pad" class:ready={pad && pads.support(pad) === "ready"} role="status">
    {@html icons.gamepad}{pad
      ? `Mando conectado: ${padName(pad.id)}. ${
          {
            ready: "Listo para jugar.",
            assign: "Asigna sus botones en Ajustes, Controles.",
            unsupported: "No es compatible: usa otro o el teclado.",
          }[pads.support(pad)]
        }`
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
  }
</style>
