<script lang="ts">
  import GameTile from "./GameTile.svelte";
  import SnapshotThumb from "./SnapshotThumb.svelte";
  import { accentOf } from "./accent.ts";
  import { icons } from "./icons.ts";
  import { when } from "./saves.ts";
  import { playLabel, type GameCard } from "./library-view.ts";
  import { featuredGame, homeRows, type HomeItem } from "./home-view.ts";
  import { displayName } from "./game-name.ts";
  import { artUrl } from "./recognizer.ts";
  import { consoleLogo } from "./console-art.ts";
  import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";
  // The start screen (ADR-024): the game played last, large, with its two
  // actions; then rows of games to go through with the D-pad. No consoles:
  // a console is a property of a game, not a step before it.
  let {
    games,
    loading,
    padMode,
    oncontinue,
    onsaves,
    oninfo,
    onadd,
  }: {
    games: GameCard[];
    loading: boolean;
    /** Modo mando: no «Añadir» (the browser opens no file picker from a pad). */
    padMode: boolean;
    oncontinue: (entry: GameCard, system: SystemInfo) => void;
    onsaves: (entry: GameCard, system: SystemInfo) => void;
    /** «Información»: the game's details, with Partidas (ADR-025). */
    oninfo: (entry: GameCard, system: SystemInfo) => void;
    onadd: (system?: SystemInfo) => void;
  } = $props();
  const featured = $derived(featuredGame(games));
  const rows = $derived(homeRows(games));
  const empty = $derived(!loading && !featured && !rows.length);
  /** Y on a game opens its details, where Partidas is (PadHints shows it). */
  function keydown(event: KeyboardEvent, item: HomeItem) {
    if (event.key !== "y" && event.key !== "Y") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    oninfo(item.entry, item.system);
  }
  /** The stored cover, if recognition fetched one. */
  const cover = (entry: GameCard) =>
    entry.info?.art.boxart?.state === "ok"
      ? artUrl(entry.hash, "boxart")
      : undefined;
</script>

{#if featured}
  {@const { entry, system } = featured}
  {@const name = displayName(entry)}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <section
    class="featured glow"
    style={`--accent: ${accentOf(system)}`}
    aria-label="Último juego"
    onkeydown={(e) => keydown(e, featured)}
  >
    {#if entry.preview}<div class="capture" aria-hidden="true">
        <SnapshotThumb pixels={entry.preview} fill />
      </div>{/if}
    <div class="text">
      <p class="meta">
        {#if consoleLogo(system.id)}<img
            class="meta-logo"
            src={consoleLogo(system.id)}
            alt=""
          />{/if}{system.name}{name.detail ? ` · ${name.detail}` : ""} · {when(
          entry.lastPlayedAt,
        )}
      </p>
      <h2>{name.title}</h2>
      <div class="actions">
        <button
          class="play"
          data-launch={`continue-${entry.hash}`}
          aria-label={`${playLabel(entry)} ${name.title}`}
          onclick={() => oncontinue(entry, system)}
          >{@html icons.play}{playLabel(entry)}</button
        >
        <button
          class="saves"
          aria-label={`Partidas de ${name.title}`}
          onclick={() => onsaves(entry, system)}>Partidas</button
        >
        <button
          class="saves"
          data-launch={`info-${entry.hash}`}
          aria-label={`Información de ${name.title}`}
          onclick={() => oninfo(entry, system)}>Información</button
        >
      </div>
    </div>
  </section>
{/if}

{#if empty}
  <section class="empty" aria-label="Biblioteca vacía">
    {#if padMode}
      <p class="first">Añade tu primer juego con el teclado o el ratón</p>
    {:else}
      <button class="first-add primary" onclick={() => onadd()}
        >{@html icons.plus}Añade tu primer juego</button
      >
    {/if}
  </section>
{/if}

{#each rows as row (row.id)}
  <section class="row" aria-labelledby={`row-${row.id}`}>
    <div class="row-head">
      {#if row.id !== "recent" && consoleLogo(row.id)}<img
          class="row-logo"
          src={consoleLogo(row.id)}
          alt=""
          draggable="false"
        />{/if}
      <h2 id={`row-${row.id}`}>
        {row.title}{#if row.experimental}{" "}<span class="experimental"
            >experimental</span
          >{/if}
      </h2>
      <span class="count"
        >{row.items.length === 1 ? "1 juego" : `${row.items.length} juegos`}</span
      >
    </div>
    <ul class="items" data-pad-row={row.id}>
      {#each row.items as item (item.entry.hash)}
        {@const name = displayName(item.entry).title}
        <!-- Y (or the y key) on the focused game: its details. The key comes
             from the tile inside; the item only listens. -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <li onkeydown={(e) => keydown(e, item)}>
          <GameTile
            {name}
            system={item.system}
            preview={row.shape === "landscape" ? item.entry.preview : undefined}
            art={cover(item.entry)}
            shape={row.shape}
            label={`${playLabel(item.entry)} ${name}`}
            launch={`${row.id}-${item.entry.hash}`}
            onplay={() => oncontinue(item.entry, item.system)}
          />
        </li>
      {/each}
      {#if row.id !== "recent" && !padMode}
        {@const system = row.items[0].system}
        <li>
          <button
            class="add"
            style={`--accent: ${accentOf(system)}`}
            aria-label={`Añadir un juego de ${system.name}`}
            onclick={() => onadd(system)}
            >{@html icons.plus}<span>Añadir</span></button
          >
        </li>
      {/if}
    </ul>
  </section>
{/each}

<style>
  .featured {
    position: relative;
    display: grid;
    align-items: center;
    min-height: clamp(280px, 46vh, 460px);
    margin: 0 -40px 8px;
    padding: 0 40px;
    overflow: hidden;
    border-radius: 0 0 24px 24px;
  }
  /* The capture melts into the page on every side: no frame around it. */
  .capture {
    position: absolute;
    inset: -4% -2% 0 34%;
    opacity: 0.85;
    -webkit-mask-image:
      linear-gradient(90deg, transparent, #000 40%),
      linear-gradient(0deg, transparent, #000 35%, #000 80%, transparent);
    -webkit-mask-composite: source-in;
    mask-image:
      linear-gradient(90deg, transparent, #000 40%),
      linear-gradient(0deg, transparent, #000 35%, #000 80%, transparent);
    mask-composite: intersect;
  }
  .capture :global(canvas) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    image-rendering: auto;
  }
  .text {
    position: relative;
    display: grid;
    gap: 14px;
    max-width: 560px;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    color: var(--muted);
    font-size: 15px;
  }
  .meta-logo {
    width: 30px;
    height: 30px;
    border-radius: var(--radius-s);
  }
  h2 {
    margin: 0;
  }
  .featured h2 {
    font-size: clamp(38px, 5.4vw, 68px);
    font-weight: 750;
    line-height: 1;
    letter-spacing: -0.035em;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 8px;
  }
  .actions button {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 52px;
    padding: 0 28px;
    border-radius: 10px;
    border: 0;
    font-size: 18px;
    font-weight: 650;
  }
  .play {
    background: var(--text);
    color: var(--on-accent);
  }
  .play :global(svg) {
    width: 20px;
    height: 20px;
  }
  .saves {
    background: #b3b5c238;
    color: var(--text);
  }
  .row {
    display: grid;
    gap: 12px;
    margin-top: 36px;
  }
  .row-head {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .row h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 22px;
    font-weight: 680;
    letter-spacing: -0.01em;
  }
  .row-logo {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    box-shadow: 0 6px 18px #0006;
  }
  .experimental {
    padding: 3px 9px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--gold) 14%, transparent);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--gold);
  }
  .count {
    color: var(--muted);
    font-size: 14px;
    font-weight: 450;
  }
  /* A row scrolls sideways; the focused game is scrolled into view by the
     browser, and the lift of a tile has room above and below. */
  .items {
    display: flex;
    gap: 14px;
    margin: 0 -40px;
    padding: 10px 40px 14px;
    list-style: none;
    overflow-x: auto;
    scroll-padding-inline: 40px;
    scrollbar-width: none;
  }
  .items > li {
    flex: none;
  }
  .add {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 8px;
    width: 180px;
    aspect-ratio: 3 / 4;
    border: 1px solid var(--wash-strong);
    border-radius: var(--radius-s);
    background: #ffffff06;
    color: var(--muted);
    font-size: 15px;
  }
  .add:hover,
  .add:focus-visible {
    border-color: var(--accent);
    color: var(--text);
  }
  .add :global(svg),
  .first-add :global(svg) {
    width: 28px;
    height: 28px;
  }
  .empty {
    display: grid;
    place-items: center;
    min-height: 50vh;
  }
  .first {
    color: var(--muted);
    font-size: 20px;
  }
  .first-add {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    min-height: 60px;
    padding: 0 32px;
    font-size: 20px;
  }
  @media (max-width: 760px) {
    .featured {
      margin: 0 -16px 8px;
      padding: 32px 16px;
      align-items: end;
    }
    .capture {
      inset: 0;
      opacity: 0.45;
      -webkit-mask-image: linear-gradient(0deg, transparent, #000 60%);
      mask-image: linear-gradient(0deg, transparent, #000 60%);
    }
    .items {
      margin: 0 -16px;
      padding-inline: 16px;
      scroll-padding-inline: 16px;
    }
  }
</style>
