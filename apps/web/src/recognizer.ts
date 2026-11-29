// Covers on the page side (ADR-025): which remembered games to recognise,
// when to download their images (only online, only if the player keeps
// downloads on, with spaced retries) and what to tell the player. The
// recognition Worker does the hashing and the storing; this module owns
// the network, so the CSP's single extra origin is used from one place.
import {
  due,
  classify,
  nextAttempt,
  readArtSetting,
  writeArtSetting,
  type Outcome,
} from "../../../packages/storage/src/art-queue.ts";
import {
  readArt,
  removeArt,
  clearArt,
} from "../../../packages/storage/src/art-store.ts";
import { thumbUrl } from "../../../packages/storage/src/game-index.ts";
import { needsLookup } from "../../../packages/storage/src/recognize.ts";
import {
  ART_KINDS,
  type ArtKind,
  type ArtState,
  type GameInfo,
} from "../../../packages/storage/src/game-info.ts";
import {
  setGameInfo,
  type LibraryEntry,
} from "../../../packages/storage/src/library.ts";
import { system as findSystem } from "../../../packages/runtime/src/systems.ts";
import type {
  RecognizerReply,
  RecognizerRequest,
} from "./recognizer.worker.ts";

const TIMEOUT_MS = 15_000;
const PARALLEL = 2;

type Problem = Extract<ArtState, "offline" | "server" | "storage">;
/** `first`: the game had never been looked up (the notice «Reconocido»). */
type RecognizedListener = (
  hash: string,
  info: GameInfo,
  first: boolean,
) => void;
const recognizedListeners = new Set<RecognizedListener>();
const problemListeners = new Set<(problem: Problem) => void>();

let worker: Worker | undefined;
let nextId = 0;
const waiting = new Map<number, (reply: RecognizerReply) => void>();
/** Consoles whose index the running Worker holds (gone with the Worker). */
const sent = new Set<string>();
/** Each console's index commit, once read this visit (outlives the Worker). */
const indexSource = new Map<string, string>();
let enabled = readArtSetting();
let held = false;
let known: readonly LibraryEntry[] = [];
const queued = new Set<string>();
let queue: LibraryEntry[] = [];
let running = false;
let timer = 0;

function call(request: RecognizerRequest & { id: number }) {
  worker ??= start();
  return new Promise<RecognizerReply>((resolve) => {
    waiting.set(request.id, resolve);
    worker!.postMessage(request);
  });
}

function start() {
  const created = new Worker(
    new URL("./recognizer.worker.ts", import.meta.url),
    {
      type: "module",
    },
  );
  created.onmessage = (event: MessageEvent<RecognizerReply>) => {
    const done = waiting.get(event.data.id);
    waiting.delete(event.data.id);
    done?.(event.data);
  };
  // A Worker that cannot load or dies (an old chunk after an update, memory)
  // must not leave the queue waiting forever: its calls fail and the next
  // one starts a new Worker.
  const fail = () => {
    if (worker === created) {
      worker = undefined;
      sent.clear();
    }
    created.terminate();
    for (const [id, done] of waiting)
      done({ type: "recognized", id, error: "Worker detenido" });
    waiting.clear();
  };
  created.onerror = fail;
  created.onmessageerror = fail;
  if (held)
    created.postMessage({ type: "hold", on: true } satisfies RecognizerRequest);
  return created;
}

/** The index commit, read from the start of the file without parsing it here. */
const sourceOf = (text: string) =>
  /"source":"([^"]+)"/.exec(text.slice(0, 200))?.[1];

async function indexText(system: string): Promise<string | undefined> {
  if (sent.has(system)) return undefined;
  const response = await fetch(
    `${import.meta.env.BASE_URL}game-index/${system}.json`,
  );
  if (!response.ok) throw Error("índice no disponible");
  const text = await response.text();
  const source = sourceOf(text);
  if (!source) throw Error("índice no válido");
  sent.add(system);
  indexSource.set(system, source);
  return text;
}

const lookupDue = (entry: LibraryEntry) =>
  needsLookup(entry.info, indexSource.get(entry.system));

async function lookUp(entry: LibraryEntry): Promise<GameInfo | undefined> {
  const disc = !!findSystem(entry.system)?.disc;
  let index: string | undefined;
  try {
    index = await indexText(entry.system);
  } catch {
    return undefined; // The index comes with the app: try again later.
  }
  const reply = await call({
    type: "recognize",
    id: ++nextId,
    hash: entry.hash,
    system: entry.system,
    disc,
    files: entry.files,
    index,
  });
  if (reply.type !== "recognized" || !reply.result) {
    // A failure before the Worker held this console's index means it was not kept.
    if (
      index !== undefined &&
      reply.type === "recognized" &&
      reply.error === "índice no disponible"
    )
      sent.delete(entry.system);
    return undefined;
  }
  const { source, discs, ...found } = reply.result;
  const info: GameInfo = {
    ...found,
    fileName: entry.info?.fileName ?? entry.name,
    index: source,
    art: entry.info?.name === found.name ? (entry.info?.art ?? {}) : {},
  };
  if (discs && discs > 1) info.discs = discs;
  return info;
}

async function download(
  hash: string,
  system: string,
  name: string,
  kind: ArtKind,
): Promise<Outcome> {
  const url = thumbUrl(system, kind, name);
  if (!url) return { status: 404 };
  if (!navigator.onLine) return { error: "offline" };
  let response: Response;
  try {
    // Only the system and the official name leave the device (ADR-025).
    response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      referrerPolicy: "no-referrer",
      credentials: "omit",
    });
  } catch (error) {
    if (!navigator.onLine) return { error: "offline" };
    return {
      error:
        error instanceof DOMException && error.name === "TimeoutError"
          ? "timeout"
          : "network",
    };
  }
  if (response.status !== 200) return { status: response.status };
  let image: Blob;
  try {
    image = await response.blob();
  } catch {
    return { error: "network" }; // The body was cut off.
  }
  const stored = await call({ type: "store", id: ++nextId, hash, kind, image });
  if (stored.type !== "stored") return { error: "write" };
  if (stored.error)
    return { error: stored.error === "quota" ? "quota" : "write" };
  return { status: 200 };
}

function tell(problem: Problem) {
  for (const listener of problemListeners) listener(problem);
}

/** Problems to tell once the result is saved (not for a game removed meanwhile). */
async function fetchArt(
  entry: LibraryEntry,
  info: GameInfo,
  problems: Set<Problem>,
) {
  const now = Date.now();
  const online = navigator.onLine;
  if (!online && enabled && info.status === "recognized") {
    const waitingKinds = ART_KINDS.filter(
      (k) => !["ok", "missing"].includes(info.art[k]?.state ?? "pending"),
    );
    for (const kind of waitingKinds)
      info.art[kind] = {
        state: "offline",
        attempts: info.art[kind]?.attempts ?? 0,
      };
    if (waitingKinds.length) problems.add("offline");
    return;
  }
  const kinds = due(info, now, online, enabled);
  for (let i = 0; i < kinds.length; i += PARALLEL)
    await Promise.all(
      kinds.slice(i, i + PARALLEL).map(async (kind) => {
        const outcome = await download(
          entry.hash,
          entry.system,
          info.name!,
          kind,
        );
        const state = classify(outcome);
        const attempts =
          (info.art[kind]?.attempts ?? 0) + (state === "offline" ? 0 : 1);
        const status: GameInfo["art"][ArtKind] = { state, attempts };
        const next = nextAttempt({ state, attempts }, Date.now());
        if (next !== undefined) status.next = next;
        info.art[kind] = status;
        if (state === "offline" || state === "server" || state === "storage")
          problems.add(state);
        if (state === "ok") forget(entry.hash, kind);
      }),
    );
}

async function handle(entry: LibraryEntry) {
  let info = entry.info ? structuredClone(entry.info) : undefined;
  if (lookupDue(entry)) {
    info = await lookUp(entry);
    if (!info) return;
  }
  if (!info) return;
  const problems = new Set<Problem>();
  await fetchArt(entry, info, problems);
  if (JSON.stringify(info) === JSON.stringify(entry.info)) return;
  if (!(await setGameInfo(entry.hash, info))) {
    await removeArt(entry.hash); // Removed meanwhile: leave nothing behind.
    return;
  }
  for (const problem of problems) tell(problem);
  for (const listener of recognizedListeners)
    listener(entry.hash, info, !entry.info);
}

async function drain() {
  if (running) return;
  running = true;
  try {
    while (queue.length && !held) {
      const entry = queue.shift()!;
      try {
        await handle(entry);
      } catch {
        // One game failing never stops the others; it is tried again later.
      } finally {
        queued.delete(entry.hash);
      }
    }
  } finally {
    running = false;
  }
  if (!queue.length) stop();
  schedule();
}

/** Idle: the Worker goes (with the indices it held) until it is needed again. */
function stop() {
  if (!worker || waiting.size) return;
  worker.terminate();
  worker = undefined;
  sent.clear();
}

/** Wakes up for the earliest retry still due. */
function schedule() {
  clearTimeout(timer);
  const next = known
    .flatMap((e) => ART_KINDS.map((k) => e.info?.art[k]?.next))
    .filter((t): t is number => t !== undefined)
    .sort((a, b) => a - b)[0];
  // Offline or during a game nothing is fetched; «online» and hold(false) resume.
  if (next === undefined || !enabled || held || !navigator.onLine) return;
  timer = window.setTimeout(
    () => catchUp(known),
    Math.max(next - Date.now(), 1000),
  );
}

/** Queues the games that are not recognised yet or have images due. */
export function catchUp(entries: readonly LibraryEntry[]) {
  known = entries;
  const now = Date.now();
  for (const entry of entries) {
    if (queued.has(entry.hash)) continue;
    const info = entry.info;
    const wanted =
      lookupDue(entry) ||
      (info && due(info, now, navigator.onLine, enabled).length > 0) ||
      (info &&
        !navigator.onLine &&
        enabled &&
        info.status === "recognized" &&
        ART_KINDS.some((k) => (info.art[k]?.state ?? "pending") === "pending"));
    if (!wanted) continue;
    queued.add(entry.hash);
    queue.push(entry);
  }
  void drain();
}

/** True while a game runs: nothing competes with it. */
export function hold(on: boolean) {
  held = on;
  worker?.postMessage({ type: "hold", on } satisfies RecognizerRequest);
  if (!on) void drain();
}

/** «Reintentar» in the game's details. */
export function retry(entry: LibraryEntry) {
  if (!entry.info) return catchUp([entry]);
  const info = structuredClone(entry.info);
  for (const kind of ART_KINDS) {
    const art = info.art[kind];
    if (art && art.state !== "ok" && art.state !== "missing")
      info.art[kind] = { state: "pending", attempts: 0 };
  }
  queued.delete(entry.hash);
  catchUp([...known.filter((e) => e.hash !== entry.hash), { ...entry, info }]);
}

export const artEnabled = () => enabled;
export function setArtEnabled(on: boolean) {
  enabled = on;
  writeArtSetting(on);
  if (on) catchUp(known);
  else clearTimeout(timer);
}

/** «Borrar carátulas descargadas»: every image goes, and is fetched again later. */
export async function clearAllArt() {
  await clearArt();
  for (const url of urls.values())
    void url.then((u) => u && URL.revokeObjectURL(u));
  urls.clear();
  const reset: LibraryEntry[] = [];
  for (const entry of known) {
    if (!entry.info || !Object.keys(entry.info.art).length) continue;
    const info = { ...entry.info, art: {} };
    if (await setGameInfo(entry.hash, info)) reset.push({ ...entry, info });
  }
  for (const listener of recognizedListeners)
    for (const entry of reset) listener(entry.hash, entry.info!, false);
}

export function onRecognized(listener: RecognizedListener) {
  recognizedListeners.add(listener);
  return () => recognizedListeners.delete(listener);
}
export function onArtProblem(listener: (problem: Problem) => void) {
  problemListeners.add(listener);
  return () => problemListeners.delete(listener);
}

const urls = new Map<string, Promise<string | undefined>>();
function forget(hash: string, kind: ArtKind) {
  const key = `${hash}:${kind}`;
  void urls.get(key)?.then((u) => u && URL.revokeObjectURL(u));
  urls.delete(key);
}
/** A blob: URL for a stored image, made once per session. */
export function artUrl(
  hash: string,
  kind: ArtKind,
): Promise<string | undefined> {
  const key = `${hash}:${kind}`;
  let url = urls.get(key);
  if (!url) {
    url = readArt(hash, kind).then((file) =>
      file ? URL.createObjectURL(file) : undefined,
    );
    urls.set(key, url);
  }
  return url;
}

if (typeof window !== "undefined")
  window.addEventListener("online", () => catchUp(known));
