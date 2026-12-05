/**
 * When the device cannot keep a game's speed (ADR-026). Lowering the
 * resolution of a console drawn by the GPU is the answer, and it is a
 * performance notice, not an error: the game goes on and the next session
 * opens at the lower resolution (the core sets it when it starts). Only
 * when there was nothing to lower does the game pause and say why.
 */
export type SlowVerdict = {
  pause: boolean;
  tone: "notice" | "problem";
  message: string;
};

export function whenTooSlow({
  lowered,
  slowMotion,
  loweredBefore,
}: {
  /** The resolution ceiling was just lowered for the next session. */
  lowered: boolean;
  /** PS2: it runs below its speed instead of pausing. */
  slowMotion: boolean;
  /**
   * Lowered earlier in this session: the device stays slow until the next
   * one, so play goes on quietly (the notice was already given).
   */
  loweredBefore: boolean;
}): SlowVerdict {
  if (loweredBefore) return { pause: false, tone: "notice", message: "" };
  if (lowered)
    return {
      pause: false,
      tone: "notice",
      message: slowMotion
        ? "Va por debajo de su velocidad a esta resolución. La próxima vez que abras el juego se verá a una resolución menor y más fluida."
        : "Este equipo va justo a esta resolución. Sigue jugando: la próxima vez que abras el juego se verá a una resolución menor y más fluida.",
    };
  return {
    pause: true,
    tone: "problem",
    message:
      "Este dispositivo no consigue mantener la velocidad del juego. Reanuda para seguir; el juego nunca se acelera para recuperar.",
  };
}
