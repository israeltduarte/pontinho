import { describe, expect, it } from 'vitest';
import { play, type Config, type Round } from './game';
import { ranking } from './history';
import { standings, titles } from './titles';

const config = (names: string[], bursts = 1): Config => ({ seats: names.map((name, i) => ({ id: `p${i}`, name })), limit: 100, bursts });
const r = (...scores: (number | null)[]): Round =>
  Object.fromEntries(scores.flatMap((s, i) => (s === null ? [] : [[`p${i}`, s]])));
const saved = (c: Config, rounds: Round[]) => ({ savedAt: '2026-12-29T00:00:00Z', config: c, rounds });

describe('títulos', () => {
  it('reconhece a virada de quem estava em último', () => {
    const c = config(['A', 'B', 'C']);
    const rounds = [r(30, 5, 0), r(30, 5, 10), r(30, 0, 10), r(0, 95, 95)];
    expect(titles(c, rounds)[0]).toMatchObject({ name: 'A', title: 'Grande virada', detail: 'Estava em último na rodada 3 e venceu' });
  });
  it('conta o total que parou a um ponto de estourar', () => {
    const c = config(['A', 'B', 'C'], 0);
    const all = titles(c, [r(99, 0, 10), r(20, 0, 95)]);
    expect(all).toContainEqual({ id: 'p0', name: 'A', title: 'Passou raspando', detail: 'Parou em 99 na rodada 1' });
  });
  it('dá no máximo um título por jogador e nenhum em caso de empate', () => {
    const c = config(['A', 'B', 'C', 'D']);
    for (const rounds of [[r(120, 120, 120, 0)], [r(120, 130, 50, 0), r(130, 60, 70, 0)]]) {
      const ids = titles(c, rounds).map((t) => t.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(titles(c, [r(120, 120, 120, 0)]).some((t) => t.title === 'Estouro do século')).toBe(false);
  });
});

describe('classificação', () => {
  it('põe o vencedor primeiro e quem saiu antes por último', () => {
    const c = config(['A', 'B', 'C', 'D'], 0);
    const game = play(c, [r(150, 0, 10, 20), r(null, 0, 120, 10), r(null, 0, null, 120)]);
    expect(standings(game).map((p) => p.name)).toEqual(['B', 'D', 'C', 'A']);
  });
  it('quem entrou no meio não perde posição por isso', () => {
    const c = config(['A', 'B', 'C'], 0);
    c.seats[2]!.joinedAt = 1;
    const game = play(c, [r(10, 20), r(120, 0, 5), r(null, 120, 0)]);
    expect(standings(game).map((p) => p.name)).toEqual(['C', 'B', 'A']);
  });
});

describe('ranking', () => {
  const aWins = saved(config(['Ana', 'Beto']), [r(0, 120)]);
  const bWins = saved(config(['Ana', 'Beto']), [r(120, 0)]);
  it('soma vitórias, estouros e a maior sequência', () => {
    const [first, second] = ranking([aWins, aWins, bWins, aWins]);
    expect(first).toEqual({ name: 'Ana', played: 4, wins: 3, bursts: 1, streak: 2, nicknames: [] });
    expect(second).toEqual({ name: 'Beto', played: 4, wins: 1, bursts: 3, streak: 1, nicknames: [] });
  });
  it('junta a mesma pessoa por nome e ignora partida sem fim', () => {
    const other = saved(config(['ana ', 'Caio']), [r(0, 120)]);
    const open = saved(config(['Ana', 'Beto']), [r(5, 0)]);
    expect(ranking([aWins, other, open]).find((x) => x.name.trim() === 'ana')).toMatchObject({ played: 2, wins: 2 });
  });
});
