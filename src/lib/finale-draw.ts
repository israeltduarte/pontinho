/** Quantas comemorações existem em `finales/`. Fica à parte para o sorteio não carregar os desenhos. */
export const FINALES = 7;

const KEY = 'pontinho:comemoracoes';

/** Sorteia uma comemoração. Nenhuma se repete até todas terem aparecido. */
export function drawFinale(random = Math.random): number {
  // A primeira já era conhecida antes das outras.
  let seen = [0];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(saved)) seen = saved.filter((n) => Number.isInteger(n) && n >= 0 && n < FINALES);
  } catch {
    // Nada salvo: vale o começo.
  }
  // Volta completa: só a última fica de fora, para não sair duas vezes seguidas.
  if (new Set(seen).size >= FINALES) seen = seen.slice(-1);
  const left = Array.from({ length: FINALES }, (_, i) => i).filter((i) => !seen.includes(i));
  const pick = left[Math.floor(random() * left.length)]!;
  try {
    localStorage.setItem(KEY, JSON.stringify([...seen, pick]));
  } catch {
    // Sem onde guardar: a próxima pode repetir.
  }
  return pick;
}
