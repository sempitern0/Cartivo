// Browsers Cartivo's CSS is written for (ADR-027): about two years back, as
// the rest of the app already needs (color-mix, :has, module workers).
// Lightning CSS adds the prefixes and fallbacks these versions need and
// drops the ones they no longer do; versions are encoded major << 16 | minor << 8.
const version = (major: number, minor = 0) => (major << 16) | (minor << 8);

export const cssTargets = {
  chrome: version(111),
  edge: version(111),
  firefox: version(113),
  safari: version(16, 4),
  ios_saf: version(16, 4),
  samsung: version(22),
};
