import { play, type Config, type Round } from './game';

export interface PastMatch {
  savedAt: string;
  config: Config;
  rounds: Round[];
}

export interface Rank {
  name: string;
  played: number;
  wins: number;
  bursts: number;
  /** Maior sequência de vitórias, contando só as partidas que jogou. */
  streak: number;
  /** Outros nomes que a mesma pessoa usou. */
  nicknames: string[];
}

/** Apelido (em minúsculas) → nome que aparece no ranking. As partidas guardadas não mudam. */
export type Aliases = Record<string, string>;

const HISTORY_KEY = 'pontinho:historico';
const ALIASES_KEY = 'pontinho:apelidos';
const keyOf = (name: string) => name.trim().toLocaleLowerCase('pt-BR');

export function loadHistory(): PastMatch[] {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as PastMatch[];
    return Array.isArray(list) ? list.filter((m) => Array.isArray(m?.rounds) && Array.isArray(m?.config?.seats)) : [];
  } catch {
    return [];
  }
}

export function archive(match: PastMatch) {
  if (!match.rounds.length) return;
  storeHistory([...loadHistory(), match]);
}

export function storeHistory(list: PastMatch[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {
    // Sem espaço ou navegação privada: segue sem arquivar.
  }
}

export function loadAliases(): Aliases {
  try {
    const saved = JSON.parse(localStorage.getItem(ALIASES_KEY) ?? '{}') as Aliases;
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

export function storeAliases(aliases: Aliases) {
  try {
    localStorage.setItem(ALIASES_KEY, JSON.stringify(aliases));
  } catch {
    // Sem espaço ou navegação privada: vale até fechar a página.
  }
}

/** Os nomes em `names`, e tudo que já estava junto deles, passam a contar para `keep`. */
export function mergeNames(aliases: Aliases, names: string[], keep: string): Aliases {
  const keys = new Set(names.map(keyOf));
  const next = Object.fromEntries(Object.entries(aliases).map(([from, to]) => [from, keys.has(keyOf(to)) ? keep : to]));
  for (const key of keys) next[key] = keep;
  delete next[keyOf(keep)];
  return next;
}

export const splitName = (aliases: Aliases, name: string): Aliases =>
  Object.fromEntries(Object.entries(aliases).filter(([, to]) => keyOf(to) !== keyOf(name)));

/** Nome de cada jogador no ranking. Dois da mesma partida nunca são a mesma pessoa: o apelido volta a contar sozinho. */
function resolve(names: string[], aliases: Aliases): string[] {
  const resolved = names.map((name) => aliases[keyOf(name)] ?? name);
  const keys = resolved.map(keyOf);
  return resolved.map((name, i) => (keys.indexOf(keys[i]!) === keys.lastIndexOf(keys[i]!) ? name : names[i]!));
}

/** Dois dos nomes que já jogaram a mesma partida, e por isso são pessoas diferentes. */
export function playedTogether(matches: PastMatch[], names: string[], aliases: Aliases): [string, string] | null {
  const keys = new Set(names.map(keyOf));
  for (const { config } of matches) {
    const here = resolve(config.seats.map((s) => s.name), aliases).filter((name) => keys.has(keyOf(name)));
    if (here.length > 1) return [here[0]!, here[1]!];
  }
  return null;
}

/** Junta por nome, porque quem sai e volta à lista de jogadores ganha outro id. Só partidas terminadas contam. */
export function ranking(matches: PastMatch[], aliases: Aliases = {}): Rank[] {
  const ranks = new Map<string, Rank & { run: number }>();
  for (const { config, rounds } of matches) {
    const game = play(config, rounds);
    if (game.result.kind === 'playing') continue;
    const winner = game.result.kind === 'won' ? game.result.winner.id : null;
    const names = resolve(game.players.map((p) => p.name), aliases);
    for (const [i, p] of game.players.entries()) {
      const name = names[i]!;
      const key = keyOf(name);
      const rank = ranks.get(key) ?? { name, played: 0, wins: 0, bursts: 0, streak: 0, nicknames: [], run: 0 };
      rank.name = name;
      if (keyOf(p.name) !== key && !rank.nicknames.some((n) => keyOf(n) === keyOf(p.name))) rank.nicknames.push(p.name);
      rank.played += 1;
      rank.bursts += game.outcomes.filter((o) => o.burst.includes(p.id)).length;
      rank.run = p.id === winner ? rank.run + 1 : 0;
      rank.wins += p.id === winner ? 1 : 0;
      rank.streak = Math.max(rank.streak, rank.run);
      ranks.set(key, rank);
    }
  }
  return [...ranks.values()]
    .map(({ run: _, ...rank }) => rank)
    .sort((a, b) => b.wins - a.wins || b.wins / b.played - a.wins / a.played || a.bursts - b.bursts || a.name.localeCompare(b.name));
}
