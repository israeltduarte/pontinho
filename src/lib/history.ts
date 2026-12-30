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
}

const HISTORY_KEY = 'pontinho:historico';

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

/** Junta por nome, porque quem sai e volta à lista de jogadores ganha outro id. Só partidas terminadas contam. */
export function ranking(matches: PastMatch[]): Rank[] {
  const ranks = new Map<string, Rank & { run: number }>();
  for (const { config, rounds } of matches) {
    const game = play(config, rounds);
    if (game.result.kind === 'playing') continue;
    const winner = game.result.kind === 'won' ? game.result.winner.id : null;
    for (const p of game.players) {
      const key = p.name.trim().toLocaleLowerCase('pt-BR');
      const rank = ranks.get(key) ?? { name: p.name, played: 0, wins: 0, bursts: 0, streak: 0, run: 0 };
      rank.name = p.name;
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
