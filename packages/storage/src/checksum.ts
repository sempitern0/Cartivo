// CRC32 for recognition (ADR-025): the key No-Intro and Redump use. Discs
// reach gigabytes, so a Blob is read in blocks and never whole. hash-wasm
// (MIT) does the arithmetic.
import { createCRC32 } from "hash-wasm";

const BLOCK = 8 * 1024 * 1024;

const value = (digest: Uint8Array) =>
  ((digest[0] << 24) | (digest[1] << 16) | (digest[2] << 8) | digest[3]) >>> 0;

export async function crc32(bytes: Uint8Array): Promise<number> {
  const hasher = await createCRC32();
  hasher.init();
  hasher.update(bytes);
  return value(hasher.digest("binary"));
}

/** The CRC32 of a Blob, read `chunk` bytes at a time; rejects with AbortError when `signal` aborts. */
export async function crc32Blob(
  blob: Blob,
  signal?: AbortSignal,
  chunk = BLOCK,
): Promise<number> {
  const hasher = await createCRC32();
  hasher.init();
  for (let at = 0; at < blob.size; at += chunk) {
    signal?.throwIfAborted();
    hasher.update(
      new Uint8Array(await blob.slice(at, at + chunk).arrayBuffer()),
    );
  }
  signal?.throwIfAborted();
  return value(hasher.digest("binary"));
}
