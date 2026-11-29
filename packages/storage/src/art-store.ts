// Downloaded images (ADR-025) in OPFS: art/<hash>/<kind>.png, shared by
// every profile and keyed like the library copy, so removing a game or
// pruning the library removes its images too.
import type { ArtKind } from "./game-info.ts";
import { isSha256, writeFile } from "./library.ts";

/** The part of an OPFS directory art/ uses (tests pass a fake). */
export type ArtDirectory = Pick<
  FileSystemDirectoryHandle,
  "removeEntry" | "getDirectoryHandle"
> & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
};

async function artDir(create: boolean): Promise<ArtDirectory> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle("art", {
    create,
  }) as unknown as Promise<ArtDirectory>;
}

const fileName = (kind: ArtKind) => `${kind}.png`;

/** Throws QuotaExceededError (or another DOMException) if it cannot be stored. */
export async function writeArt(hash: string, kind: ArtKind, image: Blob) {
  if (!isSha256(hash)) throw Error("Juego no identificado");
  const folder = await (
    await artDir(true)
  ).getDirectoryHandle(hash, { create: true });
  await writeFile(folder, fileName(kind), image);
}

export async function readArt(
  hash: string,
  kind: ArtKind,
): Promise<File | undefined> {
  if (!isSha256(hash)) return undefined;
  try {
    const folder = await (await artDir(false)).getDirectoryHandle(hash);
    return await (await folder.getFileHandle(fileName(kind))).getFile();
  } catch {
    return undefined;
  }
}

export async function removeArt(hash: string) {
  try {
    await (await artDir(false)).removeEntry(hash, { recursive: true });
  } catch {
    // Already gone.
  }
}

/** «Borrar carátulas descargadas». */
export async function clearArt() {
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry("art", { recursive: true });
  } catch {
    // Nothing stored.
  }
}

/** Removes the images of games no longer in the catalogue; how many folders went. */
export async function pruneArt(
  known: ReadonlySet<string>,
  dir?: ArtDirectory,
): Promise<number> {
  const art = dir ?? (await artDir(false).catch(() => undefined));
  if (!art) return 0;
  const stale: string[] = [];
  for await (const [name] of art.entries())
    if (!known.has(name)) stale.push(name);
  for (const name of stale)
    await art.removeEntry(name, { recursive: true }).catch(() => {});
  return stale.length;
}
