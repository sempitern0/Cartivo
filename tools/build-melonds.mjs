// Builds cores/melonds (Nintendo DS) to standalone WebAssembly and records
// what was built. Run in CI only, on explicit request, or locally to try the
// bridge (a local dist/ is never committed). Needs emcc from
// cores/melonds/toolchain.json.
// cores/melonds/sources.txt lists melonDS's own `core` library and Teakra
// (src/CMakeLists.txt) without the JIT, OpenGL or the GDB stub.
//   node tools/build-melonds.mjs           build + write dist/, manifest, sbom
//   node tools/build-melonds.mjs --verify  build into a temp dir and compare
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const root = resolve(import.meta.dirname, "..");
const core = join(root, "cores/melonds");
const work = join(core, "build");
const verify = process.argv.includes("--verify");
const pins = JSON.parse(readFileSync(join(core, "toolchain.json"), "utf8"));
const run = (cmd, args, opts = {}) =>
  (execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...opts }) ?? "").trim();
const sha256 = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

const emcc = run("emcc", ["--version"]).split("\n")[0];
if (!emcc.includes(` ${pins.emsdk.version} `))
  throw Error(`emcc ${pins.emsdk.version} requerido; encontrado: ${emcc}`);

mkdirSync(work, { recursive: true });
const melonds = join(work, "melonds");
const { repository, tag, commit } = pins.melonds;
if (!existsSync(join(melonds, ".git")))
  run("git", ["-c", "advice.detachedHead=false", "clone", "--depth", "1", "--branch", tag, repository, melonds], { stdio: "inherit" });
const head = run("git", ["-C", melonds, "rev-parse", "HEAD"]);
if (head !== commit) throw Error(`melonDS: ${head} no es el commit fijado ${commit}`);

// What CMake would generate from src/version.h.in.
const gen = join(work, "gen");
mkdirSync(gen, { recursive: true });
writeFileSync(
  join(gen, "version.h"),
  [
    '#define MELONDS_URL "https://melonds.kuribo64.net"',
    `#define MELONDS_VERSION_BASE "${tag}"`,
    '#define MELONDS_VERSION_SUFFIX ""',
    "#define MELONDS_VERSION MELONDS_VERSION_BASE MELONDS_VERSION_SUFFIX",
    "",
  ].join("\n"),
);

const sources = readFileSync(join(core, "sources.txt"), "utf8").split("\n").filter(Boolean);
const optimize = ["-O3", "-flto", "-msimd128"];
const flags = [
  ...optimize, "-DNDEBUG", "-fwrapv",
  // As system headers: the bridge's own warnings stay readable.
  ...[gen, ...["src", "src/teakra/include", "src/teakra/src"].map((d) => join(melonds, d))]
    .map((dir) => `-isystem${dir}`),
  // Deterministic paths in the binary, independent of the runner layout.
  `-ffile-prefix-map=${melonds}=/melonds`, `-ffile-prefix-map=${root}=/cartivo`,
];
const objects = join(work, "obj");
rmSync(objects, { recursive: true, force: true });
mkdirSync(objects, { recursive: true });

const bridge = join(core, "src/cartivo.cpp");
const jobs = [...sources.map((s) => join(melonds, s)), bridge].map((source, i) => ({
  source,
  object: join(objects, `${String(i).padStart(3, "0")}.o`),
}));
const built = jobs.map(({ object }) => object);
const compile = promisify(execFile);
const pending = [...jobs];
await Promise.all(
  Array.from({ length: Math.min(availableParallelism(), 6) }, async () => {
    for (let job = pending.shift(); job; job = pending.shift()) {
      const cpp = job.source.endsWith(".cpp");
      const warnings = job.source === bridge ? ["-Wall", "-Wextra"] : ["-w"];
      const { stderr } = await compile(cpp ? "em++" : "emcc", [
        ...(cpp ? ["-std=c++17"] : []), ...flags, ...warnings,
        "-c", job.source, "-o", job.object,
      ]);
      if (job.source === bridge) process.stderr.write(stderr);
    }
  }),
);

const exports = [
  "malloc", "free", "cartivo_create", "cartivo_free",
  "cartivo_save_size", "cartivo_load_save", "cartivo_save",
  "cartivo_set_input", "cartivo_set_touch", "cartivo_frame_rate",
  "cartivo_frames", "cartivo_pixels", "cartivo_audio",
  "cartivo_state_size", "cartivo_save_state", "cartivo_load_state",
];
const out = verify ? mkdtempSync(join(tmpdir(), "melonds-")) : join(core, "dist");
if (!verify) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
run("em++", [
  ...optimize, "--no-entry",
  "-sSTANDALONE_WASM=1", "-sFILESYSTEM=0", "-sALLOW_MEMORY_GROWTH=1",
  "-sINITIAL_MEMORY=128MB", "-sMAXIMUM_MEMORY=1GB", "-sSTACK_SIZE=2MB",
  `-sEXPORTED_FUNCTIONS=${exports.map((e) => `_${e}`).join(",")}`,
  ...built,
  "-o", join(out, "melonds.wasm"),
], { stdio: "inherit" });
const files = [{ path: "dist/melonds.wasm", sha256: sha256(join(out, "melonds.wasm")) }];

if (verify) {
  const manifest = JSON.parse(readFileSync(join(core, "manifest.json"), "utf8"));
  if (JSON.stringify(manifest.files) !== JSON.stringify(files)) {
    console.error("Build no reproducible.\nVersionado:", manifest.files, "\nNuevo:", files);
    process.exit(1);
  }
  console.log("Build reproducible:", files[0].sha256.slice(0, 12));
  process.exit(0);
}

const emscripten = "https://github.com/emscripten-core/emscripten";
const sbom = [
  { name: "melonDS (core)", version: tag, license: "GPL-3.0-or-later", repository },
  { name: "FreeBIOS / DraStic BIOS replacement (src/FreeBIOS.cpp)", version: tag, license: "BSD-2-Clause", repository },
  { name: "Teakra (src/teakra)", version: tag, license: "MIT", repository },
  { name: "FatFs (src/fatfs)", version: tag, license: "LicenseRef-FatFs", repository },
  { name: "blip_buf (src/blip-buf)", version: tag, license: "LGPL-2.1-or-later", repository },
  { name: "xxHash (src/xxhash)", version: tag, license: "BSD-2-Clause", repository },
  { name: "tiny-AES-c (src/tiny-AES-c)", version: tag, license: "Unlicense", repository },
  { name: "SHA-1 (src/sha1)", version: tag, license: "LicenseRef-public-domain", repository },
  { name: "Emscripten system libraries", version: pins.emsdk.version, license: "MIT OR NCSA", repository: emscripten },
  { name: "musl libc (Emscripten)", version: pins.emsdk.version, license: "MIT", repository: emscripten },
  { name: "libc++ and libc++abi (Emscripten)", version: pins.emsdk.version, license: "Apache-2.0 WITH LLVM-exception", repository: emscripten },
  { name: "compiler-rt (Emscripten)", version: pins.emsdk.version, license: "Apache-2.0 WITH LLVM-exception", repository: emscripten },
  { name: "dlmalloc (Emscripten)", version: pins.emsdk.version, license: "CC0-1.0", repository: emscripten },
];
writeFileSync(join(core, "sbom.json"), JSON.stringify(sbom, null, 2) + "\n");

const manifest = {
  id: "melonds-wasm",
  engine: "WebAssembly (standalone)",
  upstream: { name: "melonDS", ...pins.melonds },
  toolchain: { emcc, emsdk: `${pins.emsdk.version} (${pins.emsdk.commit})` },
  platforms: ["NDS"],
  biosRequired: false,
  bios: "FreeBIOS (built in, BSD-2-Clause) and generated firmware settings; no BIOS or firmware file is loaded",
  sources: sources.length,
  patchedFiles: [],
  exports,
  dependencies: sbom.length,
  files,
};
writeFileSync(join(core, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`melonDS ${tag} → ${files.map((f) => `${f.path} ${f.sha256.slice(0, 12)}`).join(", ")}`);
