// «Acerca de»: who made what Cartivo runs, from the same records the player
// uses (systems.ts) and LICENSES.md. Licence texts live in public/licenses/.
import type {
  CoreInfo,
  SystemInfo,
} from "../../../packages/runtime/src/systems.ts";

export type License = CoreInfo["licenses"][number];

export type Credit = {
  label: string;
  /** What it is for, in the player's terms. */
  role: string;
  licenses: License[];
  /** A licence named without a file of its own to link. */
  unlinked?: string;
};

/**
 * What each console plays, in the player's words: formats and chips stay in
 * systems.ts (`formatNote`) and docs/compatibility/, where they are proved.
 */
export const consoleNotes: Readonly<Record<string, string>> = {
  nes: "Los cartuchos de la consola de 8 bits de Nintendo.",
  gb: "Los cartuchos de la primera portátil de Nintendo.",
  gbc: "Los cartuchos de la Game Boy en color.",
  gba: "Los cartuchos de la portátil de 32 bits de Nintendo.",
  nds: "Los cartuchos de la portátil de dos pantallas, con su pantalla táctil.",
  snes: "Los cartuchos de la Super Nintendo, también los que traen chips especiales.",
  sms: "Los cartuchos de la consola de 8 bits de Sega.",
  gg: "Los cartuchos de la portátil en color de Sega.",
  md: "Los cartuchos de la Mega Drive, con el mando de 3 o de 6 botones.",
  ps1: "Los discos de la primera PlayStation, también los juegos de varios discos.",
  n64: "Los cartuchos de la Nintendo 64, con su stick analógico. Necesita un equipo con gráficos 3D.",
  ps2: "Los discos de la PlayStation 2, guardados como archivo. Pide un equipo potente.",
};

/** Each core once, with the consoles it runs and its licences once each. */
export function coreCredits(
  systems: readonly SystemInfo[],
): { label: string; consoles: string[]; licenses: License[] }[] {
  const byCore = new Map<
    string,
    { label: string; consoles: string[]; licenses: License[] }
  >();
  for (const system of systems)
    for (const core of system.cores) {
      const entry = byCore.get(core.id) ?? {
        label: core.label,
        consoles: [],
        licenses: [],
      };
      entry.consoles.push(system.name);
      for (const license of core.licenses)
        if (!entry.licenses.some((l) => l.href === license.href))
          entry.licenses.push(license);
      byCore.set(core.id, entry);
    }
  return [...byCore.values()];
}

/** The rest of what ships with the app (LICENSES.md). */
export const appCredits: readonly Credit[] = [
  {
    label: "Svelte",
    role: "Interfaz",
    licenses: [{ name: "MIT", href: "licenses/svelte-MIT.txt" }],
  },
  {
    label: "Bits UI",
    role: "Componentes accesibles",
    licenses: [],
    unlinked: "MIT",
  },
  {
    label: "Onest",
    role: "Tipografía",
    licenses: [{ name: "OFL-1.1", href: "licenses/onest-OFL-1.1.txt" }],
  },
  {
    label: "Interface Sounds de Kenney",
    role: "Sonidos de la interfaz",
    licenses: [
      { name: "CC0 1.0", href: "licenses/kenney-interface-sounds-CC0.txt" },
    ],
  },
  {
    label: "libretro-database (No-Intro y Redump)",
    role: "Reconocimiento de juegos",
    licenses: [
      {
        name: "CC-BY-SA 4.0",
        href: "licenses/libretro-database-CC-BY-SA-4.0.txt",
      },
    ],
  },
  {
    label: "Avisos de terceros",
    role: "Procedencia de cada componente",
    licenses: [{ name: "NOTICE", href: "licenses/NOTICE.txt" }],
  },
];
