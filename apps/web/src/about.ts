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
