import { play, type Config, type Game, type Round } from './game';

export interface Title {
  id: string;
  name: string;
  title: string;
  detail: string;
}

/** Quem tem o maior valor, só se ninguém empata com ele. */
function top<T>(items: T[], score: (item: T) => number, min: number): T | null {
  const best = Math.max(...items.map(score));
  const tied = items.filter((item) => score(item) === best);
  return best >= min && tied.length === 1 ? tied[0]! : null;
}

/** Títulos da partida encerrada, do mais raro para o mais comum. Cada jogador leva no máximo um. */
export function titles(config: Config, rounds: Round[], game: Game = play(config, rounds)): Title[] {
  const stats = game.players.map((p) => {
    const turns = game.outcomes.flatMap((o, i) =>
      p.id in o.rawTotals
        ? [{ n: i + 1, points: rounds[i]![p.id] ?? 0, raw: o.rawTotals[p.id]!, burst: o.burst.includes(p.id) }]
        : [],
    );
    const safe = turns.filter((t) => !t.burst);
    return {
      id: p.id,
      name: p.name,
      out: p.out,
      turns,
      bursts: turns.filter((t) => t.burst).length,
      zeros: turns.filter((t) => t.points === 0).length,
      close: safe.reduce((a, t) => (t.raw > a.raw ? t : a), { n: 0, raw: 0 }),
      worst: turns.reduce((a, t) => (t.raw > a.raw ? t : a), { n: 0, raw: 0 }),
      heavy: turns.reduce((a, t) => (t.points > a.points ? t : a), { n: 0, points: 0 }),
    };
  });

  const found: Title[] = [];
  const give = (who: { id: string; name: string } | null | undefined, title: string, detail: () => string) => {
    if (who && !found.some((t) => t.id === who.id)) found.push({ id: who.id, name: who.name, title, detail: detail() });
  };

  // Virada: o vencedor esteve sozinho em último, da metade da partida em diante.
  if (game.result.kind === 'won' && rounds.length >= 4) {
    const winner = game.result.winner;
    for (let i = rounds.length - 1; i >= Math.ceil(rounds.length / 2); i--) {
      const alive = play(config, rounds.slice(0, i)).players.filter((p) => !p.out);
      if (alive.length > 2 && top(alive, (p) => p.total, 1)?.id === winner.id) {
        give(winner, 'Grande virada', () => `Estava em último na rodada ${i} e venceu`);
        break;
      }
    }
  }
  const close = top(stats, (s) => s.close.raw, config.limit - 3);
  give(close, 'Passou raspando', () => `Parou em ${close!.close.raw} na rodada ${close!.close.n}`);
  const burst = top(stats, (s) => s.bursts, 2);
  give(burst, 'Coroa do estouro', () => `Estourou ${burst!.bursts} vezes`);
  const light = top(stats, (s) => s.zeros, 2);
  give(light, 'Mão leve', () => `Bateu ${light!.zeros} vezes`);
  const worst = top(stats, (s) => s.worst.raw, Math.round(config.limit * 1.2));
  give(worst, 'Estouro do século', () => `Foi a ${worst!.worst.raw} na rodada ${worst!.worst.n}`);
  const clean = rounds.length >= 4 ? stats.filter((s) => !s.bursts && !s.out) : [];
  if (clean.length === 1) give(clean[0], 'Intocável', () => 'Não estourou nenhuma vez');
  const heavy = top(stats, (s) => s.heavy.points, Math.round(config.limit * 0.4));
  give(heavy, 'Mão pesada', () => `Fez ${heavy!.heavy.points} de uma vez na rodada ${heavy!.heavy.n}`);
  return found;
}

/** Classificação final: o vencedor e depois quem durou mais. */
export function standings(game: Game) {
  const lasted = (id: string) => game.outcomes.filter((o) => id in o.rawTotals).length + (game.outcomes.at(-1)?.alive.includes(id) ? 1 : 0);
  const joined = (p: { joinedAt?: number }) => p.joinedAt ?? 0;
  return [...game.players].sort((a, b) => lasted(b.id) + joined(b) - (lasted(a.id) + joined(a)) || a.total - b.total);
}
