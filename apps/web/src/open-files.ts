// What the files opened together are (ADR-024): the game and its console, or
// what is still missing to know it. Asks nothing that the files answer: a
// disc two consoles could read says which one in its SYSTEM.CNF.
import {
  detectGame,
  gameCandidates,
  MAX_CD_BYTES,
  system,
  type GameFiles,
  type SystemInfo,
} from "../../../packages/runtime/src/systems.ts";
import {
  cueFiles,
  resolveDisc,
  sheetText,
  trackName,
} from "../../../packages/storage/src/cue.ts";
import {
  contradicts,
  SNIFF_BYTES,
  sniffSystem,
} from "../../../packages/runtime/src/sniff.ts";
import { rawMode } from "../../../packages/storage/src/cd-sector.ts";
import {
  isZip,
  zipFiles,
  type LazyFile,
} from "../../../packages/storage/src/zip.ts";
import {
  discConsole,
  foreignDisc,
} from "../../../packages/storage/src/system-cnf.ts";

export type OpenedFiles =
  | { kind: "game"; game: GameFiles<File> }
  /** A .cue or .m3u opened without files it names. */
  | { kind: "missing"; file: File; missing: string[] }
  /** Files for several consoles, and nothing in them says which. */
  | { kind: "ambiguous"; files: File[]; options: SystemInfo[] }
  /** Several games at once: one of them is played. */
  | { kind: "several"; games: GameChoice[] }
  | { kind: "unknown" };

/** One of several games opened together; its files are read when chosen. */
export type GameChoice = { name: string; size: number; files: LazyFile[] };

/** The files a game's sheet misses and the track its first disc boots (tiny reads). */
async function discLayout({ file, extra }: GameFiles<File>) {
  const text = (f: File) => sheetText(f.name, f);
  try {
    const { parts, boots, missing } = await resolveDisc(file, extra, text);
    const named = (name: string) =>
      parts.find((p) => trackName(p.name) === trackName(name))?.file;
    const boot = boots.length ? named(boots[0]) : undefined;
    if (!boot || !/\.cue$/i.test(boot.name)) return { missing, track: boot };
    const [first] = cueFiles(await text(boot));
    return { missing, track: first ? named(first) : undefined };
  } catch {
    return { missing: [] }; // unreadable or not a sheet: the Worker reports it
  }
}

const loose = (file: File): LazyFile => ({
  name: file.name,
  size: file.size,
  open: () => Promise.resolve(file),
});

const headOf = async (file: Blob, bytes: number) =>
  new Uint8Array(await file.slice(0, bytes).arrayBuffer());

const ARCHIVE = /\.(7z|rar)$/i;
/** What a disc may bring besides its image: never a game by itself. */
const COMPANION = /\.(sbi|sub|ccd)$/i;
/** A disc by itself, or the sheet of one. */
const DISC = /\.(cue|chd|img|iso)$/i;
/** The end of a name that says which disc it is: « (Disc 2)», « CD2». */
const DISC_NUMBER =
  /\s*[([]?\b(?:disc|disk|disco|cd)\s*\d+(?:\s*of\s*\d+)?[)\]]?/i;

/** The files opened, with the contents of any .zip in its place. */
async function unpack(files: readonly File[]): Promise<LazyFile[]> {
  const lists = await Promise.all(
    files.map(async (file) => {
      if (ARCHIVE.test(file.name))
        throw Error(
          `Cartivo abre juegos en .zip, pero no en .7z ni .rar. Descomprime «${file.name}» y abre lo que hay dentro.`,
        );
      if (!isZip(await headOf(file, 4))) return [loose(file)];
      const inside = await zipFiles(file);
      const games = inside.filter(
        (f) => gameCandidates([f]).length || COMPANION.test(f.name),
      );
      // A lone file with an unusual name may still say what it is.
      if (!games.length && inside.length !== 1)
        throw Error(
          `«${file.name}» no contiene ningún juego que Cartivo abra.`,
        );
      return games.length ? games : inside;
    }),
  );
  return lists
    .flat()
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

/** «Juego (Disc 2) (USA).cue» → «Juego (USA)»: the discs of a game share it. */
const discTitle = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(DISC_NUMBER, "")
    .trim();

/** The discs of one game: the same name but for their number, all CDs. */
const sameGame = (discs: readonly LazyFile[]) =>
  discs.length > 1 &&
  new Set(discs.map((f) => discTitle(f.name).toLowerCase())).size === 1 &&
  discs.every((f) => DISC_NUMBER.test(f.name) && f.size <= MAX_CD_BYTES);

/**
 * The separate games among the files: one entry for each, with the files it
 * may need. The discs of one game are a single entry, with the .m3u that
 * lists them written here when the player has none.
 */
function separate(opened: readonly LazyFile[]): GameChoice[] {
  const useful = opened.filter(
    (f) => gameCandidates([f]).length || COMPANION.test(f.name),
  );
  const files = useful.length ? useful : opened;
  const choice = (name: string, own: LazyFile[]): GameChoice => ({
    name,
    size: own.reduce((sum, f) => sum + f.size, 0),
    files: own,
  });
  const ending = (pattern: RegExp) => files.filter((f) => pattern.test(f.name));
  const lists = ending(/\.m3u$/i);
  const sheets = ending(/\.cue$/i);
  const discs = lists.length ? lists : sheets.length ? sheets : ending(DISC);
  if (!lists.length && sameGame(discs)) {
    const text = discs.map((f) => f.name).join("\n");
    const list = loose(new File([text], `${discTitle(discs[0].name)}.m3u`));
    return [choice(list.name, [list, ...files])];
  }
  // With a sheet or another .bin around, a .bin is a track of a disc.
  const tracks = discs.length || ending(/\.bin$/i).length > 1;
  const cartridges = files.filter(
    (f) =>
      gameCandidates([f]).some((game) => !game.system.disc) &&
      !(tracks && /\.bin$/i.test(f.name)),
  );
  if (discs.length + cartridges.length < 2)
    return files.length ? [choice(files[0].name, [...files])] : [];
  const parts = files.filter(
    (f) => !discs.includes(f) && !cartridges.includes(f),
  );
  return [
    ...discs.map((f) => choice(f.name, [f, ...parts])),
    ...cartridges.map((f) => choice(f.name, [f])),
  ];
}

/**
 * The console a cartridge says it is for, when its name says another or
 * none; undefined to go by the name.
 */
async function consoleInside(
  file: File,
  named: SystemInfo | undefined,
): Promise<SystemInfo | undefined> {
  if (named?.disc) return undefined;
  const head = await headOf(file, SNIFF_BYTES);
  const id =
    sniffSystem(head, file.size) ??
    (rawMode(head) === undefined ? undefined : await consoleOfDisc(file));
  return id && (!named || contradicts(named.id, id)) ? system(id) : undefined;
}

/** Throws for the disc of a console that Cartivo does not emulate. */
async function consoleOfDisc(track: File) {
  const read = async (offset: number, count: number) =>
    new Uint8Array(await track.slice(offset, offset + count).arrayBuffer());
  const foreign = await foreignDisc(read);
  if (foreign)
    throw Error(`Es un disco de ${foreign}, que Cartivo no puede jugar.`);
  return discConsole(read, track.size);
}

/**
 * What the files opened together are, reading as little of them as it takes.
 * `preferred` (a console's «Añadir», or the choice in the dialog) only
 * settles what the files leave open. Throws, with a reason for the player,
 * for an archive that cannot be read.
 */
export async function identifyGame(
  opened: readonly File[],
  preferred?: SystemInfo,
): Promise<OpenedFiles> {
  const games = separate(await unpack(opened));
  if (!games.length) return { kind: "unknown" };
  if (games.length > 1) return { kind: "several", games };
  const files = await Promise.all(games[0].files.map((f) => f.open()));
  const candidates = gameCandidates(files);
  const cartridge = files.length === 1 ? files[0] : candidates[0]?.file;
  if (cartridge && !candidates[0]?.system.disc) {
    const inside = await consoleInside(cartridge, candidates[0]?.system);
    if (inside)
      return {
        kind: "game",
        game: { system: inside, file: cartridge, extra: [] },
      };
  }
  if (!candidates.length) return { kind: "unknown" };
  if (candidates[0].system.disc) {
    const { missing, track } = await discLayout(candidates[0]);
    if (missing.length)
      return { kind: "missing", file: candidates[0].file, missing };
    if (track) {
      const id = await consoleOfDisc(track);
      const game = candidates.find((c) => c.system.id === id);
      if (game && candidates.length > 1) return { kind: "game", game };
    }
  }
  const { found, ambiguous } = detectGame(files, preferred) ?? {};
  if (found) return { kind: "game", game: found };
  return { kind: "ambiguous", files, options: ambiguous ?? [] };
}

type DroppedEntry = FileSystemEntry &
  Partial<FileSystemFileEntry & FileSystemDirectoryEntry>;

async function entryFiles(entry: DroppedEntry): Promise<File[]> {
  if (entry.isFile)
    return [await new Promise<File>((ok, fail) => entry.file!(ok, fail))];
  const reader = entry.createReader!();
  const files: File[] = [];
  // Each call brings a batch (100 in Chromium), until an empty one.
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((ok, fail) =>
      reader.readEntries(ok, fail),
    );
    if (!batch.length) return files;
    for (const child of batch)
      files.push(...(await entryFiles(child as DroppedEntry)));
  }
}

/**
 * The files of a drop, opening the folders among them. Call it while the
 * event is being handled: the browser empties the transfer afterwards.
 */
export function droppedFiles(transfer: DataTransfer): Promise<File[]> {
  const files = Array.from(transfer.files);
  const entries = Array.from(transfer.items ?? [], (item) =>
    item.kind === "file" ? item.webkitGetAsEntry?.() : null,
  ).filter((entry) => !!entry);
  if (!entries.some((entry) => entry.isDirectory))
    return Promise.resolve(files);
  return Promise.all(entries.map(entryFiles)).then((lists) => lists.flat());
}
