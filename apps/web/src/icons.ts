// Original line icons for the Cartivo shell (24×24, currentColor stroke).
// Rendered with {@html}; every icon is decorative and hidden from assistive
// technology, so the surrounding control must carry the accessible name.
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const icons = {
  // A classic eight-tooth cog with its axle.
  gear: svg(
    '<path d="M19.08 9.84L21.42 10.17V13.83L19.08 14.16L18.53 15.47L19.96 17.37L17.37 19.96L15.47 18.53L14.16 19.08L13.83 21.42H10.17L9.84 19.08L8.53 18.53L6.63 19.96L4.04 17.37L5.47 15.47L4.92 14.16L2.58 13.83V10.17L4.92 9.84L5.47 8.53L4.04 6.63L6.63 4.04L8.53 5.47L9.84 4.92L10.17 2.58H13.83L14.16 4.92L15.47 5.47L17.37 4.04L19.96 6.63L18.53 8.53Z"/><circle cx="12" cy="12" r="3"/>',
  ),
  // A game cartridge with a plus on its label: «put a game in».
  cartridge: svg(
    '<path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5V17l-2 2v2H7v-2l-2-2V4.5A1.5 1.5 0 0 1 6.5 3z"/><rect x="8" y="6" width="8" height="7.5" rx="1"/><path d="M12 7.8v3.9M10.05 9.75h3.9M9.5 21v-2M12 21v-2M14.5 21v-2"/>',
  ),
  sliders: svg(
    '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  ),
  monitor: svg(
    '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  ),
  folder: svg(
    '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
  ),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  info: svg(
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.5v.5"/>',
  ),
  back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  keyboard: svg(
    '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 14h.01M18 14h.01M9 14h6"/>',
  ),
  gamepad: svg(
    '<path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.8 3.4a2 2 0 0 1-3.4.9L14.6 15H9.4l-2.1 2.2a2 2 0 0 1-3.4-.9l-.8-3.4A4 4 0 0 1 7 8z"/><path d="M7.5 11v3M6 12.5h3M15.5 12h.01M17.5 13.5h.01"/>',
  ),
  save: svg(
    '<path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  ),
  play: svg('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
  swap: svg('<path d="M7 4v15M3 8l4-4 4 4M17 20V5M13 16l4 4 4-4"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  pencil: svg(
    '<path d="M4 20l4.2-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5.2 16 4 20z"/><path d="M14.5 6.5l3 3"/>',
  ),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  library: svg(
    '<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  ),
  disc: svg(
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 6.5a5.5 5.5 0 0 1 5 3.2"/>',
  ),
  more: svg(
    '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  ),
  hide: svg(
    '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.5.9-1.6 2.5-3.2 3.8M6.6 7.7C4.6 9 3.1 10.9 2.5 12c1 1.8 4.5 6 9.5 6 1.6 0 3-.4 4.3-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  ),
  erase: svg(
    '<path d="M4 20h16M7.5 16.5 3.9 12.9a1.5 1.5 0 0 1 0-2.1l7-7a1.5 1.5 0 0 1 2.1 0l5.2 5.2a1.5 1.5 0 0 1 0 2.1L11.5 18H8.9a2 2 0 0 1-1.4-.6zM9 8l7 7"/>',
  ),
} as const;
