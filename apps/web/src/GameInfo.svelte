<script lang="ts">
  import { Dialog } from "bits-ui";
  import { fade, scale } from "svelte/transition";
  import { motion } from "./motion.svelte.ts";
  import { accentOf } from "./accent.ts";
  import { consoleLogo } from "./console-art.ts";
  import { icons } from "./icons.ts";
  import { playLabel, type GameCard } from "./library-view.ts";
  import { artMessage, displayName } from "./game-name.ts";
  import { artEnabled, artUrl, retry } from "./recognizer.ts";
  import {
    ART_KINDS,
    type ArtKind,
  } from "../../../packages/storage/src/game-info.ts";
  import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";
  // «Información» (ADR-025): a game's page, like a streaming service's
  // details. Its images, official name, facts and how it was recognised;
  // why an image is missing; and its two actions, Jugar and Partidas.
  let {
    game,
    onplay,
    onsaves,
    onclose,
  }: {
    game: { entry: GameCard; system: SystemInfo } | undefined;
    onplay: (entry: GameCard, system: SystemInfo) => void;
    onsaves: (entry: GameCard, system: SystemInfo) => void;
    onclose: () => void;
  } = $props();
  const SHOTS: ArtKind[] = ["title", "snap"];
  const KIND_LABEL: Record<ArtKind, string> = {
    boxart: "Carátula",
    title: "Pantalla de título",
    snap: "Captura",
  };
  const facts = (entry: GameCard) => {
    const f = entry.info?.facts;
    if (!f) return [];
    return (
      [
        ["Año", f.year],
        ["Desarrolladora", f.developer],
        ["Editora", f.publisher],
        ["Género", f.genre],
        ["Jugadores", f.players],
        ["Discos", entry.info?.discs],
      ] as const
    ).filter(([, value]) => value !== undefined);
  };
  const method = (entry: GameCard) => {
    const info = entry.info;
    if (info?.status !== "recognized") return undefined;
    return info.method === "serial"
      ? `Por el serial del disco (${info.key?.replace(/^serial:/, "")})`
      : `Por la suma CRC32 del archivo (${info.key?.replace(/^crc:/, "").replace(":", ", ")} bytes)`;
  };
  const image = (entry: GameCard, kind: ArtKind) =>
    entry.info?.art[kind]?.state === "ok"
      ? artUrl(entry.hash, kind)
      : Promise.resolve(undefined);
  const missing = (entry: GameCard) =>
    entry.info?.status === "recognized" &&
    ART_KINDS.some((kind) =>
      ["offline", "server", "storage"].includes(
        entry.info?.art[kind]?.state ?? "",
      ),
    );
</script>

<Dialog.Root
  open={!!game}
  onOpenChange={(open) => {
    if (!open) onclose();
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay forceMount>
      {#snippet child({ props, open })}
        {#if open}<div
            {...props}
            class="info-overlay"
            transition:fade={{ duration: motion.ms(160) }}
          ></div>{/if}
      {/snippet}
    </Dialog.Overlay>
    <Dialog.Content forceMount>
      {#snippet child({ props, open })}
        {#if open && game}
          {@const { entry, system } = game}
          {@const name = displayName(entry)}
          <div
            {...props}
            class="info-dialog"
            style:--accent={accentOf(system)}
            data-pad-scope
            transition:scale={{ start: 0.96, duration: motion.ms(200) }}
          >
            <div class="info-cover">
              {#await image(entry, "boxart") then url}
                {#if url}<img src={url} alt={`Carátula de ${name.title}`} />
                {:else}{#if consoleLogo(system.id)}<img
                      class="info-mark"
                      src={consoleLogo(system.id)}
                      alt=""
                    />{/if}<p class="info-missing" role="status">
                    {artMessage(entry.info, "boxart", artEnabled())}
                  </p>{/if}
              {/await}
            </div>
            <div class="info-text">
              <p class="info-meta">
                {system.name}{name.detail ? ` · ${name.detail}` : ""}
              </p>
              <Dialog.Title class="info-title">{name.title}</Dialog.Title>
              <div class="info-actions">
                <button
                  class="primary"
                  onclick={() => onplay(entry, system)}
                  >{@html icons.play}{playLabel(entry)}</button
                >
                <button onclick={() => onsaves(entry, system)}>Partidas</button>
                {#if missing(entry)}<button onclick={() => retry(entry)}
                    >Reintentar</button
                  >{/if}
              </div>
              {#if facts(entry).length}
                <dl class="info-facts">
                  {#each facts(entry) as [label, value] (label)}
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  {/each}
                </dl>
              {/if}
              <div class="info-shots">
                {#each SHOTS as kind (kind)}
                  {#await image(entry, kind) then url}
                    {#if url}<img src={url} alt={`${KIND_LABEL[kind]} de ${name.title}`} />{/if}
                  {/await}
                {/each}
              </div>
              <Dialog.Description class="info-source">
                {#if method(entry)}Reconocido: {method(entry)}.{/if}
                Archivo: {entry.info?.fileName ?? entry.name}.
              </Dialog.Description>
              {#if entry.info?.status === "recognized"}<p class="info-credit">
                  Datos: No-Intro y Redump vía libretro-database (CC-BY-SA 4.0).
                  Imágenes: libretro-thumbnails.
                </p>{/if}
            </div>
            <Dialog.Close class="icon-button info-close" aria-label="Cerrar información"
              >{@html icons.close}</Dialog.Close
            >
          </div>
        {/if}
      {/snippet}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  :global(.info-overlay) {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    background: var(--veil-strong);
    backdrop-filter: blur(4px);
  }
  :global(.info-dialog) {
    position: fixed;
    z-index: var(--z-modal-top);
    top: 50%;
    left: 50%;
    translate: -50% -50%;
    display: grid;
    grid-template-columns: minmax(0, 240px) minmax(0, 1fr);
    gap: 28px;
    width: min(860px, calc(100vw - 32px));
    max-height: calc(100dvh - 32px);
    overflow: auto;
    padding: 28px;
    border-radius: 20px;
    background:
      radial-gradient(
        ellipse 55% 65% at 74% 38%,
        color-mix(in srgb, var(--accent) 9%, transparent),
        transparent 72%
      ),
      var(--surface);
    box-shadow: 0 30px 80px var(--veil);
  }
  :global(.info-cover) {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    aspect-ratio: 3 / 4;
    border-radius: var(--radius);
    overflow: hidden;
    background: linear-gradient(
      160deg,
      color-mix(in srgb, var(--accent) 20%, transparent),
      var(--bg) 70%
    );
  }
  :global(.info-cover img) {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  :global(.info-missing) {
    margin: 0;
    padding: 16px;
    color: var(--muted);
    font-size: 14px;
    text-align: center;
  }
  :global(.info-meta) {
    margin: 0;
    color: var(--muted);
    font-size: 14px;
  }
  :global(.info-mark) {
    width: 44%;
    opacity: 0.6;
  }
  :global(.info-cover img.info-mark) {
    width: 42%;
    height: auto;
    opacity: 0.6;
  }
  :global(.info-actions button) {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 0 22px;
    border: 0;
    border-radius: 10px;
    background: var(--wash-strong);
    font-weight: 600;
  }
  :global(.info-actions button.primary) {
    background: var(--text);
    color: var(--on-accent);
  }
  :global(.info-actions button :is(svg)) {
    width: 18px;
    height: 18px;
  }
  :global(.info-title) {
    font-weight: 750;
    letter-spacing: -0.025em;
    margin: 4px 40px 18px 0;
    font-size: clamp(24px, 3vw, 34px);
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  :global(.info-actions) {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 20px;
  }
  :global(.info-facts) {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 6px 16px;
    margin: 0 0 20px;
    font-size: 15px;
  }
  :global(.info-facts dt) {
    color: var(--muted);
  }
  :global(.info-facts dd) {
    margin: 0;
  }
  :global(.info-shots) {
    display: flex;
    gap: 10px;
    margin-bottom: 16px;
  }
  :global(.info-shots img) {
    width: calc(50% - 5px);
    border-radius: var(--radius-s);
    image-rendering: pixelated;
  }
  :global(.info-source),
  :global(.info-credit) {
    margin: 0 0 6px;
    color: var(--muted);
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  :global(.info-close) {
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--wash);
    position: absolute;
    top: 16px;
    right: 16px;
  }
  @media (max-width: 640px) {
    :global(.info-dialog) {
      grid-template-columns: minmax(0, 1fr);
    }
    :global(.info-cover) {
      max-width: 200px;
    }
  }
</style>
