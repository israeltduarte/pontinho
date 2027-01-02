let context: AudioContext | undefined;

/** O navegador só libera som dentro de um toque. Chamado ao fechar cada rodada. */
export function unlockAudio() {
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume();
  } catch {
    // Sem áudio neste navegador: tudo segue mudo.
  }
}

export const audio = () => context;
