// The app's CSS reaches every supported browser (ADR-027): Lightning CSS adds
// the prefixes and fallbacks the targets in apps/web/css-targets.ts need.
import { test } from "node:test";
import assert from "node:assert/strict";
import { preprocessCSS, resolveConfig } from "vite";

const config = await resolveConfig(
  {
    root: "apps/web",
    configFile: "apps/web/vite.config.ts",
    logLevel: "silent",
  },
  "build",
);
const css = async (code: string) =>
  (await preprocessCSS(code, "/sample.css", config)).code;

test("Safari 16.4 gets the prefixed blur and text-size rules", async () => {
  const out = await css(
    ".a{backdrop-filter:blur(8px)}.b{text-size-adjust:100%;user-select:none}",
  );
  assert.match(out, /-webkit-backdrop-filter:\s*blur\(8px\)/);
  assert.match(out, /backdrop-filter:\s*blur\(8px\)/);
  assert.match(out, /-webkit-text-size-adjust/);
  assert.match(out, /-webkit-user-select:\s*none/);
});

test("prefixes the supported browsers no longer need are dropped", async () => {
  const out = await css(".a{-webkit-border-radius:4px;border-radius:4px}");
  assert.doesNotMatch(out, /-webkit-border-radius/);
});
