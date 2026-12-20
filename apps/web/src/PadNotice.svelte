<!--
  A pad came or went (pads.svelte.ts): whether it can play and what to do if
  not. Drawn by whoever has the screen: the page, the running game (also in
  full screen) or the pause.
-->
<script lang="ts">
  import { icons } from "./icons.ts";
  import { pads, type PadNews } from "./pads.svelte.ts";
  let { place = "page" }: { place?: "page" | "game" | "pause" } = $props();

  const titles: Record<PadNews["kind"], string> = {
    ready: "Mando conectado",
    off: "Mando conectado, sin usar",
    assign: "Mando sin configurar",
    unsupported: "Mando no compatible",
    gone: "Mando desconectado",
  };
  const details = $derived<Record<PadNews["kind"], string>>({
    ready:
      place === "pause"
        ? "Reanuda la partida cuando quieras."
        : place === "game"
          ? "Ya puedes jugar con él."
          : "Listo para jugar.",
    off: "Has elegido jugar solo con el teclado.",
    assign: "Di una vez dónde está cada botón y Cartivo lo recordará.",
    unsupported: "Le faltan botones para jugar. Usa otro mando o el teclado.",
    gone:
      place === "pause"
        ? "La partida está en pausa. Vuelve a conectarlo o sigue con el teclado."
        : "Puedes seguir con el teclado.",
  });
  const news = $derived(pads.news);
  const link = $derived(
    news?.kind === "assign"
      ? "Asignar botones"
      : news?.kind === "off"
        ? "Usar el mando"
        : "",
  );
</script>

<!-- The region is always there: a reader only announces what changes in it. -->
<div class="pad-notice {place}" role="status" data-testid="pad-notice">
  {#if news}
    {#key news}
      <div class="box {news.kind}">
        <span class="icon" aria-hidden="true"
          >{@html icons.gamepad}<i
            >{@html news.kind === "ready"
              ? icons.check
              : news.kind === "gone"
                ? icons.close
                : icons.info}</i
          ></span
        >
        <p>
          <strong>{titles[news.kind]}</strong>
          <span class="name">{news.name}</span>
          <span>{details[news.kind]}</span>
          {#if link}<a href="#controles" onclick={pads.close}>{link}</a>{/if}
        </p>
        <button
          class="icon-button"
          aria-label="Cerrar aviso del mando"
          onclick={pads.close}>{@html icons.close}</button
        >
      </div>
    {/key}
  {/if}
</div>

<style>
  .pad-notice {
    position: fixed;
    z-index: var(--z-notice);
    top: calc(96px + env(safe-area-inset-top));
    right: 20px;
    width: min(380px, calc(100vw - 40px));
    pointer-events: none;
  }
  .game {
    z-index: var(--z-overlay);
    top: 84px; /* under the pause and sound buttons */
  }
  /* Clear of the open section and of the pause's own toast. */
  .pause {
    top: auto;
    bottom: 84px;
  }
  .box {
    --tone: var(--gold);
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 14px 8px 14px 16px;
    border-radius: var(--radius-m);
    background: var(--surface-raised);
    box-shadow:
      var(--shadow-float),
      inset 3px 0 0 var(--tone);
    pointer-events: auto;
    animation: arrive 0.28s var(--ease-out);
  }
  .ready {
    --tone: var(--teal);
  }
  .gone,
  .unsupported {
    --tone: var(--coral);
  }
  .icon {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--tone) 18%, transparent);
    color: var(--tone);
  }
  .icon :global(svg) {
    width: 24px;
    height: 24px;
  }
  .icon i {
    position: absolute;
    right: -3px;
    bottom: -3px;
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--tone);
    color: var(--on-accent);
  }
  .icon i :global(svg) {
    width: 12px;
    height: 12px;
    stroke-width: 3;
  }
  p {
    flex: 1;
    display: grid;
    gap: 2px;
    margin: 0;
    min-width: 0;
    color: var(--muted);
    font-size: 14px;
    line-height: 1.4;
  }
  strong {
    color: var(--text);
    font-size: 16px;
  }
  .name {
    overflow: hidden;
    color: var(--tone);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  a {
    justify-self: start;
    padding: 6px 0;
    font-weight: 650;
  }
  .icon-button {
    width: 36px;
    height: 36px;
    min-height: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--muted);
  }
  @keyframes arrive {
    from {
      opacity: 0;
      translate: 0 -12px;
    }
  }
</style>
