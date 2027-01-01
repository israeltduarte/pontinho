import { describe, expect, it } from 'vitest';
import { matchLines, valueAt } from './chart';
import type { Config, Round } from './game';

const config: Config = { seats: ['a', 'b', 'c'].map((id) => ({ id, name: id })), limit: 100, bursts: 0 };
const rounds: Round[] = [{ a: 50, b: 10, c: 60 }, { a: 60, b: 5, c: 20 }, { b: 5, c: 30 }];

describe('linhas do gráfico', () => {
  const [a, b, c] = matchLines(config, rounds) as [ReturnType<typeof matchLines>[0], ReturnType<typeof matchLines>[0], ReturnType<typeof matchLines>[0]];
  it('marca quem venceu e quem saiu', () => {
    expect([a.winner, b.winner, c.winner]).toEqual([false, true, false]);
    expect([a.out, b.out, c.out]).toEqual([true, false, true]);
  });
  it('cada linha para na rodada em que o jogador saiu', () => expect([a, b, c].map((l) => l.legs.length)).toEqual([2, 3, 3]));
  it('passa pelos totais de cada rodada', () => {
    expect([0, 1, 2].map((n) => valueAt(a, n))).toEqual([0, 50, 110]);
    expect([1, 2, 3].map((n) => valueAt(b, n))).toEqual([10, 15, 20]);
  });
  it('dá uma cor diferente para cada um', () => expect(new Set([a, b, c].map((l) => l.color)).size).toBe(3));
});
