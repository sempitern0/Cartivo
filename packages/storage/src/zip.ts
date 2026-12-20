// Games kept inside a .zip, the way most cartridges are archived. Lists what
// the archive holds from its central directory (a few KB) and inflates only
// the file asked for, with the browser's own DecompressionStream.

/** A file that is only read (or inflated) when it is opened. */
export type LazyFile = {
  name: string;
  size: number;
  open(): Promise<File>;
};

/** Larger than any CD; a DVD image has to be opened unpacked. */
const MAX_UNPACKED = 1024 * 1024 * 1024;

const EOCD = 0x06054b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;
/** The end record and the longest comment a zip can carry after it. */
const MAX_TAIL = 22 + 0xffff;

const damaged = (name: string) =>
  Error(`«${name}» está dañado o incompleto. Vuelve a descargarlo o copiarlo.`);

const viewOf = async (blob: Blob, start: number, end: number) =>
  new DataView(await blob.slice(start, end).arrayBuffer());

/** UTF-8, or the single-byte names of older tools. */
function entryName(bytes: Uint8Array) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("latin1").decode(bytes);
  }
}

/** Whether a file starts like a zip, whatever its name says. */
export const isZip = (head: Uint8Array) =>
  head[0] === 0x50 && head[1] === 0x4b && head[2] === 3 && head[3] === 4;

/** The files of a zip, in its order, without folders or hidden entries. */
export async function zipFiles(archive: File): Promise<LazyFile[]> {
  const tailAt = Math.max(0, archive.size - MAX_TAIL);
  const tail = await viewOf(archive, tailAt, archive.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== EOCD) end--;
  if (end < 0) throw damaged(archive.name);
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const at = tail.getUint32(end + 16, true);
  if (at + size > tailAt + end) throw damaged(archive.name);
  const directory = await viewOf(archive, at, at + size);
  const files: LazyFile[] = [];
  let next = 0;
  for (let i = 0; i < count; i++) {
    if (
      next + 46 > directory.byteLength ||
      directory.getUint32(next, true) !== ENTRY
    )
      throw damaged(archive.name);
    const nameLength = directory.getUint16(next + 28, true);
    const path = entryName(
      new Uint8Array(directory.buffer, next + 46, nameLength),
    );
    const name = path.split(/[\\/]/).pop()!;
    if (name && !name.startsWith(".") && !path.startsWith("__MACOSX/"))
      files.push(
        lazyEntry(archive, {
          name,
          encrypted: !!(directory.getUint16(next + 8, true) & 1),
          method: directory.getUint16(next + 10, true),
          packed: directory.getUint32(next + 20, true),
          size: directory.getUint32(next + 24, true),
          local: directory.getUint32(next + 42, true),
        }),
      );
    next +=
      46 +
      nameLength +
      directory.getUint16(next + 30, true) +
      directory.getUint16(next + 32, true);
  }
  return files;
}

type Entry = {
  name: string;
  encrypted: boolean;
  method: number;
  packed: number;
  size: number;
  /** Where its local header starts. */
  local: number;
};

function lazyEntry(archive: File, entry: Entry): LazyFile {
  const { name, size } = entry;
  return { name, size, open: () => inflate(archive, entry) };
}

async function inflate(archive: File, entry: Entry): Promise<File> {
  const { name, size, method } = entry;
  if (entry.encrypted)
    throw Error(`«${archive.name}» tiene contraseña. Descomprímelo antes.`);
  if (size > MAX_UNPACKED)
    throw Error(
      `«${name}» es demasiado grande para abrirlo dentro del .zip. Descomprímelo antes.`,
    );
  if (method !== 0 && method !== 8)
    throw Error(
      `«${archive.name}» usa una compresión que Cartivo no lee. Descomprímelo antes.`,
    );
  const local = await viewOf(archive, entry.local, entry.local + 30);
  if (local.byteLength < 30 || local.getUint32(0, true) !== LOCAL)
    throw damaged(archive.name);
  const start =
    entry.local + 30 + local.getUint16(26, true) + local.getUint16(28, true);
  const data = archive.slice(start, start + entry.packed);
  if (method === 0) {
    if (data.size !== size) throw damaged(archive.name);
    return new File([data], name);
  }
  // Counted as it comes out: a damaged archive cannot fill the memory.
  let length = 0;
  const bounded = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      length += chunk.byteLength;
      if (length > size) controller.error(damaged(archive.name));
      else controller.enqueue(chunk);
    },
  });
  try {
    const blob = await new Response(
      data
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"))
        .pipeThrough(bounded),
    ).blob();
    if (blob.size !== size) throw damaged(archive.name);
    return new File([blob], name);
  } catch {
    throw damaged(archive.name);
  }
}
