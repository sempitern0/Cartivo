<script lang="ts">
  import type { FrameMetrics } from "../../../packages/media/src/frame-metrics.ts";
  // Paused only: what the last advance requests measured (ADR-001, revision).
  let {
    diagnostics,
    loadMs,
    report,
  }: {
    diagnostics: ReturnType<FrameMetrics["snapshot"]>;
    /** Load request round trip, from creating the Worker to «loaded». */
    loadMs?: number;
    /** The session as plain text, for «Copiar informe». */
    report?: () => string;
  } = $props();
  let copied = $state("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(report!());
      copied = "Informe copiado.";
    } catch {
      copied = "No se pudo copiar: el navegador no lo permite.";
    }
  }
</script>

{#if diagnostics.samples > 0}
  <details data-player-chrome>
    <summary>Rendimiento de la sesión</summary>
    {#if loadMs !== undefined}<p data-testid="load-duration">
        Preparación del juego: {loadMs.toFixed(0)} ms (Worker, ROM, núcleo y
        almacenamiento; no incluye la espera del jugador).
      </p>{/if}
    <p>
      Últimas {diagnostics.samples} solicitudes: {diagnostics.fps.toFixed(1)} fotogramas
      emulados/s. Worker, ida y vuelta: media {diagnostics.meanMs.toFixed(1)} ms;
      percentil 95 {diagnostics.p95Ms.toFixed(1)} ms.
    </p>
    {#if diagnostics.core}<p data-testid="core-timing">
        Por fotograma: GS (GPU) {diagnostics.core.gsMs.toFixed(1)} ms; esperando
        a la consola (CPU) {diagnostics.core.waitMs.toFixed(1)} ms.
      </p>{/if}
    {#if report}<button type="button" onclick={copy}>Copiar informe</button>
      {#if copied}<span role="status">{copied}</span>{/if}{/if}
    <p>
      Medición local desde la última reanudación. No mide latencia del mando ni
      FPS de pantalla.
    </p>
  </details>
{/if}
