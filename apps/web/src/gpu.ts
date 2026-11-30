// The GPU's name as WebGL reports it (ANGLE strings on Windows), read once:
// integrated GPUs start PS2 at its own resolution (ADR-026) and the
// performance report names the device. Undefined without WebGL.
let cached: string | null | undefined;

export function gpuRenderer(): string | undefined {
  if (cached !== undefined) return cached ?? undefined;
  cached = null;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ??
      canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return undefined;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = gl.getParameter(
      info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
    );
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    cached = typeof name === "string" && name ? name : null;
  } catch {
    cached = null;
  }
  return cached ?? undefined;
}
