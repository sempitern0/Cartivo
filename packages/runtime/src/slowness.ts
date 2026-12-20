/**
 * What the player reads when the device cannot keep a game's speed
 * (ADR-026). It is a performance notice, said once a session, never an error
 * and never a pause: the game goes on, slower if need be. A console drawn by
 * the GPU can also open at a lower resolution the next time (the core sets
 * it when it starts).
 */
export function slowNotice({
  lowered,
  slowMotion,
}: {
  /** The resolution ceiling was just lowered for the next session. */
  lowered: boolean;
  /** PS2 and Nintendo DS: paced in slow motion from the start. */
  slowMotion: boolean;
}): string {
  if (!lowered)
    return "Este equipo va justo con este juego: puede ir más lento de lo normal. Cerrar otras pestañas y programas ayuda.";
  return slowMotion
    ? "Va por debajo de su velocidad a esta resolución. La próxima vez que abras el juego se verá a una resolución menor y más fluida."
    : "Este equipo va justo a esta resolución. Sigue jugando: la próxima vez que abras el juego se verá a una resolución menor y más fluida.";
}
