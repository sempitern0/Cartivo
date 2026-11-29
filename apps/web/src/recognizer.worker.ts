// Recognition Worker (ADR-025): the CPU and storage half of covers. It reads
// a remembered game's copy in OPFS, computes the CRC32 (or the disc serial)
// and looks it up in the game index; it also stores the images the page
// downloads. The page owns the network, the catalogue and the schedule.
import { crc32, crc32Blob } from "../../../packages/storage/src/checksum.ts";
import {
  parseGameIndex,
  type GameIndex,
} from "../../../packages/storage/src/game-index.ts";
import type { ArtKind } from "../../../packages/storage/src/game-info.ts";
import { matchBytes } from "../../../packages/storage/src/match-bytes.ts";
import {
  bootTrack,
  recognizeCartridge,
  recognizeDisc,
  type Recognition,
} from "../../../packages/storage/src/recognize.ts";
import {
  storedDisc,
  storedRom,
  type DiscFile,
} from "../../../packages/storage/src/library.ts";
import { writeArt } from "../../../packages/storage/src/art-store.ts";
import { discSerial } from "../../../packages/storage/src/system-cnf.ts";

export type RecognizerRequest =
  | {
      type: "recognize";
      id: number;
      hash: string;
      system: string;
      disc: boolean;
      files?: DiscFile[];
      /** The index text, sent once per console (the Worker keeps it). */
      index?: string;
    }
  | { type: "store"; id: number; hash: string; kind: ArtKind; image: Blob }
  | { type: "hold"; on: boolean };

export type RecognizerReply =
  | {
      type: "recognized";
      id: number;
      result?: Recognition & { discs?: number; source: string };
      /** Why nothing could be decided now (copy missing, index unavailable). */
      error?: string;
    }
  | { type: "stored"; id: number; error?: "quota" | "storage" };

const indices = new Map<string, GameIndex>();
let held = false;
let current: AbortController | undefined;

async function recognize(r: Extract<RecognizerRequest, { type: "recognize" }>) {
  if (r.index !== undefined) {
    const parsed = parseGameIndex(JSON.parse(r.index), r.system);
    if (parsed) indices.set(r.system, parsed);
  }
  const index = indices.get(r.system);
  if (!index) throw Error("índice no disponible");
  if (!r.disc) {
    const rom = await storedRom(r.hash);
    if (!rom) throw Error("copia no disponible");
    const bytes = matchBytes(r.system, new Uint8Array(await rom.arrayBuffer()));
    const found = recognizeCartridge(index, {
      crc: await crc32(bytes),
      size: bytes.length,
    });
    return { ...found, source: index.source };
  }
  const files = r.files && (await storedDisc(r.hash, r.files));
  if (!files) throw Error("copia no disponible");
  const boot = await bootTrack(files);
  if (boot.compressed)
    return {
      status: "compressed" as const,
      discs: boot.discs,
      source: index.source,
    };
  if (!boot.file)
    return {
      status: "unknown" as const,
      discs: boot.discs,
      source: index.source,
    };
  const file = boot.file;
  current = new AbortController();
  const crc = await crc32Blob(file, current.signal);
  let found = recognizeDisc(index, { crc, size: file.size });
  if (found.status !== "recognized") {
    const serial = await discSerial(
      async (offset, count) =>
        new Uint8Array(await file.slice(offset, offset + count).arrayBuffer()),
      file.size,
    );
    found = recognizeDisc(index, { size: file.size, serial });
  }
  return { ...found, discs: boot.discs, source: index.source };
}

/** One job at a time; a game starting holds the queue and aborts a disc. */
let chain = Promise.resolve();
self.onmessage = (event: MessageEvent<RecognizerRequest>) => {
  const r = event.data;
  if (r.type === "hold") {
    held = r.on;
    if (held) current?.abort();
    return;
  }
  chain = chain.then(async () => {
    while (held) await new Promise((wake) => setTimeout(wake, 500));
    let reply: RecognizerReply;
    if (r.type === "store") {
      try {
        await writeArt(r.hash, r.kind, r.image);
        reply = { type: "stored", id: r.id };
      } catch (error) {
        const quota =
          error instanceof DOMException && error.name === "QuotaExceededError";
        reply = {
          type: "stored",
          id: r.id,
          error: quota ? "quota" : "storage",
        };
      }
    } else {
      try {
        reply = { type: "recognized", id: r.id, result: await recognize(r) };
      } catch (error) {
        reply = {
          type: "recognized",
          id: r.id,
          error: error instanceof Error ? error.message : "error",
        };
      } finally {
        current = undefined;
      }
    }
    self.postMessage(reply);
  });
};
