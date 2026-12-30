/** Mantém a tela acesa durante a partida, até ficar um bom tempo sem ninguém mexer. */
const FORGOTTEN = 40 * 60 * 1000;

export function keepAwake() {
  if (!('wakeLock' in navigator)) return;
  let lock: WakeLockSentinel | null = null;
  let stopped = false;
  const acquire = async () => {
    if (stopped || document.hidden || (lock && !lock.released)) return;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (stopped) void got.release();
      else lock = got;
    } catch {
      // Bateria fraca ou bloqueio do navegador: a tela apaga como sempre.
    }
  };
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', acquire);
    void lock?.release();
  };
  const timer = setTimeout(stop, FORGOTTEN);
  // O navegador solta a trava quando se troca de app; na volta, pede de novo.
  document.addEventListener('visibilitychange', acquire);
  void acquire();
  return stop;
}
