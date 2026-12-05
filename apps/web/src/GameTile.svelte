<script lang="ts">
  import SnapshotThumb from "./SnapshotThumb.svelte";
  import { accentOf } from "./accent.ts";
  import { consoleLogo } from "./console-art.ts";
  import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";
  // One game as a single button (ADR-024): its cover (ADR-025), its «Al
  // salir» capture or, with neither, a dark card tinted with its console's
  // accent, and its name. Landscape in «Seguir jugando», portrait in a
  // console's row.
  let {
    name,
    system,
    preview,
    art,
    shape,
    label,
    launch,
    onplay,
  }: {
    name: string;
    system: SystemInfo;
    preview?: Uint8ClampedArray;
    /** The stored cover (a blob: URL), when there is one. */
    art?: Promise<string | undefined>;
    shape: "landscape" | "portrait";
    /** Accessible name: the action and the game («Continuar Zelda»). */
    label: string;
    /** `data-launch`: gets the focus back when the game ends. */
    launch: string;
    onplay: () => void;
  } = $props();
  const logo = $derived(consoleLogo(system.id));
</script>

<button
  class="tile {shape}"
  style={`--accent: ${accentOf(system)}`}
  aria-label={label}
  data-launch={launch}
  onclick={onplay}
>
  <span class="art" aria-hidden="true">
    {#if preview}<SnapshotThumb pixels={preview} fill />
    {:else if art}{#await art then url}{#if url}<img
            class="cover"
            src={url}
            alt=""
          />{:else if logo}<img class="mark" src={logo} alt="" draggable="false" />{/if}{/await}
    {:else if logo}<img class="mark" src={logo} alt="" draggable="false" />{/if}
    {#if shape === "landscape"}<span class="system">{system.name}</span>{/if}
  </span>
  <span class="name">{name}</span>
</button>

<style>
  .tile {
    display: grid;
    gap: 10px;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
    color: var(--muted);
    min-height: 44px;
  }
  .landscape {
    width: 300px;
  }
  .portrait {
    width: 180px;
  }
  .art {
    position: relative;
    display: block;
    overflow: hidden;
    border-radius: var(--radius-s);
    background: linear-gradient(
      160deg,
      color-mix(in srgb, var(--accent) 20%, transparent),
      var(--surface) 70%
    );
    transition:
      transform 0.18s ease,
      box-shadow 0.18s ease;
  }
  .landscape .art {
    aspect-ratio: 16 / 9;
  }
  .portrait .art {
    aspect-ratio: 3 / 4;
  }
  /* No picture yet: the console's Cartivo mark, large and quiet. */
  .mark {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 46%;
    translate: -50% -58%;
    opacity: 0.55;
    filter: saturate(0.9) drop-shadow(0 18px 30px var(--veil));
  }
  .landscape .mark {
    width: 26%;
  }
  .cover {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .landscape .cover {
    object-fit: contain;
  }
  .art :global(canvas) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .system {
    position: absolute;
    left: 12px;
    bottom: 10px;
    font-size: 13px;
    color: #f3f1edcc;
    text-shadow: 0 1px 4px var(--veil-strong);
  }
  .name {
    font-size: 16px;
    font-weight: 500;
    overflow-wrap: anywhere;
  }
  /* The game itself is the focus ring: white border and a slight lift. */
  .tile:focus-visible {
    outline: none;
  }
  .tile:hover .art,
  .tile:focus-visible .art {
    box-shadow: 0 0 0 3px var(--text);
    transform: scale(1.07);
  }
  .tile:hover .name,
  .tile:focus-visible .name {
    color: var(--text);
  }
  :global(:root[data-motion="reduce"]) .tile .art {
    transform: none;
  }
</style>
