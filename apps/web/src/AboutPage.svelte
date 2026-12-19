<!--
  «Acerca de» (#acerca): the consoles this build plays, what stays on the
  device, and the licences of Cartivo and of everything it ships. Facts come
  from systems.ts and about.ts, which follow LICENSES.md.
-->
<script lang="ts">
  import { availableSystems } from "../../../packages/runtime/src/systems.ts";
  import {
    appCredits,
    consoleNotes,
    coreCredits,
    type License,
  } from "./about.ts";
  import ConsoleIcon from "./ConsoleIcon.svelte";
  import { consoleLogo } from "./console-art.ts";

  /** Public files live under the app's base (the root or a sub-path). */
  const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
  const consoles = availableSystems();
  const cores = coreCredits(consoles);
</script>

{#snippet licenseLinks(licenses: License[])}
  {#each licenses as license (license.href)}<a
      href={asset(license.href)}
      target="_blank"
      rel="noreferrer">{license.name}</a
    >{/each}
{/snippet}

<div class="about">
  <p class="lead">
    Cartivo reúne tu colección retro en el navegador. Abres tus propios juegos y
    todo ocurre en este dispositivo, también sin conexión.
  </p>

  <section aria-labelledby="about-consoles">
    <h2 id="about-consoles">Consolas compatibles</h2>
    <ul class="consoles" aria-label="Consolas compatibles">
      {#each consoles as system (system.id)}<li>
          {#if consoleLogo(system.id)}<img
              class="logo"
              src={consoleLogo(system.id)}
              alt=""
              draggable="false"
            />{:else}<ConsoleIcon system={system.id} />{/if}
          <span class="name"
            >{system.longName}{#if system.experimental}<span class="badge"
                >En pruebas</span
              >{/if}</span
          >
          <span class="hint">{consoleNotes[system.id]}</span>
        </li>{/each}
    </ul>
    <p class="hint">
      Abre el archivo de tu juego y Cartivo reconoce la consola solo.
    </p>
  </section>

  <section aria-labelledby="about-privacy">
    <h2 id="about-privacy">Tus juegos, en tu dispositivo</h2>
    <ul class="facts">
      <li>
        Tus juegos y partidas se guardan solo en este navegador y nunca se
        suben a ningún sitio.
      </li>
      <li>
        Cartivo no incluye juegos ni BIOS de los fabricantes: las consolas que
        las necesitan usan la BIOS libre o de alto nivel de su núcleo.
      </li>
      <li>
        Con conexión, las carátulas se descargan de libretro-thumbnails
        enviando solo el nombre oficial del juego. Puedes desactivarlo en <a
          href="#ajustes/almacenamiento">Ajustes › Almacenamiento</a
        >.
      </li>
    </ul>
  </section>

  <section aria-labelledby="about-licenses">
    <h2 id="about-licenses">Licencias</h2>
    <p>
      Cartivo es para uso privado. Su código original usa la licencia <a
        href="https://polyformproject.org/licenses/noncommercial/1.0.0/"
        target="_blank"
        rel="noreferrer">PolyForm Noncommercial 1.0.0</a
      >; cada componente de terceros conserva la suya.
    </p>
    <h3>Núcleos de emulación</h3>
    <ul class="credits" aria-label="Núcleos de emulación">
      {#each cores as core (core.label)}<li>
          <span class="name">{core.label}</span>
          <span class="hint">{core.consoles.join(", ")}</span>
          <span class="links">{@render licenseLinks(core.licenses)}</span>
        </li>{/each}
    </ul>
    <h3>Componentes de la app</h3>
    <ul class="credits" aria-label="Componentes de la app">
      {#each appCredits as credit (credit.label)}<li>
          <span class="name">{credit.label}</span>
          <span class="hint">{credit.role}</span>
          <span class="links"
            >{@render licenseLinks(credit.licenses)}{credit.unlinked ??
              ""}</span
          >
        </li>{/each}
    </ul>
    <p class="hint">
      Los nombres y logotipos de las consolas son marcas de Nintendo, Sega y
      Sony, usados solo para identificarlas. Las carátulas son arte de los
      titulares de cada juego, recopilado por la comunidad de libretro.
    </p>
  </section>
</div>

<style>
  .about {
    display: grid;
    gap: 36px;
  }
  .lead {
    margin: 0;
    font-size: 18px;
    max-width: 60ch;
  }
  h2 {
    margin: 0 0 14px;
  }
  h3 {
    margin: 24px 0 8px;
    font-size: 17px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .hint {
    color: var(--muted);
  }
  .name {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-weight: 650;
  }
  /* Each console is its Cartivo logo with a line under it, no card. */
  .consoles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(148px, 100%), 1fr));
    gap: 28px 20px;
    margin-bottom: 16px;
  }
  .consoles li {
    display: grid;
    gap: 6px;
    align-content: start;
    justify-items: center;
    text-align: center;
  }
  .logo {
    width: clamp(88px, 26vw, 112px);
    aspect-ratio: 1;
    margin-bottom: 6px;
    filter: drop-shadow(0 10px 22px var(--veil));
  }
  .consoles .name {
    justify-content: center;
  }
  .consoles .hint {
    font-size: 14px;
    max-width: 24ch;
  }
  .badge {
    padding: 2px 8px;
    border-radius: var(--radius-pill);
    font-size: 12px;
    font-weight: 600;
    color: var(--gold);
    border: 1px solid currentColor;
  }
  .facts {
    display: grid;
    gap: 10px;
    padding-left: 20px;
    list-style: disc;
    max-width: 70ch;
  }
  .credits li {
    display: grid;
    /* Fixed tracks so the columns line up from one row to the next. */
    grid-template-columns: 15rem 12rem 1fr;
    align-items: center;
    gap: 4px 16px;
    min-height: var(--target);
    padding: 8px 0;
    border-bottom: 1px solid var(--border);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
  }
  /* Links keep a finger-sized target without changing the line. */
  a {
    display: inline-flex;
    align-items: center;
    min-height: var(--target);
    color: var(--blue);
  }
  p a,
  li > a {
    display: inline;
    min-height: 0;
  }
  @media (max-width: 860px) {
    .credits li {
      grid-template-columns: 1fr;
    }
  }
</style>
