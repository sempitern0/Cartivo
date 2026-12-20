// A .zip written from scratch, to test opening games inside one.
import { deflateRawSync } from "node:zlib";

type ZipOptions = { stored?: boolean; encrypted?: boolean };

/** Local headers with their data, the central directory and its end record. */
export function zipArchive(
  files: readonly { name: string; bytes: Uint8Array }[],
  { stored = false, encrypted = false }: ZipOptions = {},
): Uint8Array {
  const locals: Uint8Array[] = [];
  const entries: Uint8Array[] = [];
  let at = 0;
  for (const { name, bytes } of files) {
    const path = new TextEncoder().encode(name);
    const data = stored ? bytes : new Uint8Array(deflateRawSync(bytes));
    const common = new DataView(new ArrayBuffer(26));
    common.setUint16(0, 20, true);
    common.setUint16(2, 0x800 | (encrypted ? 1 : 0), true);
    common.setUint16(4, stored ? 0 : 8, true);
    common.setUint32(14, data.length, true);
    common.setUint32(18, bytes.length, true);
    common.setUint16(22, path.length, true);
    const fields = new Uint8Array(common.buffer);
    const local = new Uint8Array(30 + path.length + data.length);
    local.set([0x50, 0x4b, 3, 4]);
    local.set(fields, 4);
    local.set(path, 30);
    local.set(data, 30 + path.length);
    const entry = new Uint8Array(46 + path.length);
    entry.set([0x50, 0x4b, 1, 2, 20, 0]);
    entry.set(fields, 6);
    new DataView(entry.buffer).setUint32(42, at, true);
    entry.set(path, 46);
    locals.push(local);
    entries.push(entry);
    at += local.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(
    12,
    entries.reduce((n, e) => n + e.length, 0),
    true,
  );
  end.setUint32(16, at, true);
  return new Uint8Array(
    Buffer.concat([...locals, ...entries, new Uint8Array(end.buffer)]),
  );
}
