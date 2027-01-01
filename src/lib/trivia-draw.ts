/** Sorteio e preferência das curiosidades. Fica à parte da lista, que só carrega quando alguém abre. */

/** Tempo sem toque até abrir sozinha, e tempo de cada uma na tela. */
export const IDLE = 60_000;
export const EACH = 20_000;

const KEY = 'pontinho:curiosidades';
interface Saved {
  seen: number[];
  quiet?: boolean;
}

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '') as Saved;
    if (Array.isArray(saved.seen)) return saved;
  } catch {
    // Nada salvo: todas são novas.
  }
  return { seen: [] };
}
function store(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Sem onde guardar: alguma pode repetir.
  }
}

export const opensAlone = () => !load().quiet;
export const setOpensAlone = (on: boolean) => store({ ...load(), quiet: !on });

/** Sorteia uma ainda não vista entre `total`. Depois de todas, recomeça sem repetir a última. */
export function drawFact(total: number, random = Math.random): number {
  const saved = load();
  const fresh = (seen: number[]) => {
    const known = new Set(seen);
    return Array.from({ length: total }, (_, i) => i).filter((i) => !known.has(i));
  };
  let left = fresh(saved.seen);
  if (!left.length) {
    saved.seen = saved.seen.slice(-1);
    left = fresh(saved.seen);
  }
  const pick = left[Math.floor(random() * left.length)]!;
  store({ ...saved, seen: [...saved.seen, pick] });
  return pick;
}
