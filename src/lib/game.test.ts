import { describe, expect, it } from 'vitest';
import { correctRound, dealerAt, escape, play, readRound, type Config, type Round } from './game';

const config = (n: number, limit = 100, bursts = 1): Config => ({
  seats: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `J${i}` })),
  limit,
  bursts,
});
const r = (...scores: number[]): Round => Object.fromEntries(scores.map((s, i) => [`p${i}`, s]));

describe('regras', () => {
  it('99 ainda vale e 100 estoura', () => {
    const g = play(config(3), [r(99, 100, 5)]);
    expect(g.players.map((p) => p.lives)).toEqual([1, 0, 1]);
  });

  it('quem estoura volta com o maior total válido', () => {
    const g = play(config(3), [r(120, 40, 62)]);
    expect(g.players[0]).toMatchObject({ total: 62, lives: 0, lastLife: true, out: false });
    expect(g.outcomes[0]!.rawTotals.p0).toBe(120);
  });

  it('o segundo estouro elimina', () => {
    const g = play(config(3), [r(120, 40, 62), r(50, 0, 1)]);
    expect(g.players[0]!.out).toBe(true);
    expect(g.result.kind).toBe('playing');
  });

  it('vence o único que não estourou, mesmo se os outros tinham vidas', () => {
    const g = play(config(3), [r(120, 40, 130)]);
    expect(g.result).toMatchObject({ kind: 'won', winner: { id: 'p1' } });
  });

  it('se todos estouram e têm vidas, todos voltam a zero', () => {
    const g = play(config(2), [r(120, 130)]);
    expect(g.players.map((p) => p.total)).toEqual([0, 0]);
    expect(g.result.kind).toBe('playing');
  });

  it('se todos saem juntos, é empate', () => {
    expect(play(config(2, 100, 0), [r(120, 130)]).result.kind).toBe('draw');
  });
});

describe('leitura da rodada', () => {
  const { players } = play(config(3), []);
  it('completa com 0 o único campo vazio', () => {
    expect(readRound(players, { p0: '10', p2: '7' })).toEqual({ p0: 10, p1: 0, p2: 7 });
  });
  it('não completa se alguém já tem 0', () => {
    expect(readRound(players, { p0: '0', p2: '7' })).toBeNull();
  });
  it('espera quando faltam dois', () => {
    expect(readRound(players, { p0: '10' })).toBeNull();
  });
});

describe('quem dá as cartas', () => {
  const at = (c: Config, rounds: Round[]) => dealerAt(c, play(c, rounds));

  it('começa no primeiro e anda uma cadeira por rodada', () => {
    const c = config(3);
    const same = r(1, 2, 0);
    expect([0, 1, 2, 3].map((n) => at(c, Array(n).fill(same)))).toEqual(['p0', 'p1', 'p2', 'p0']);
  });

  it('pula quem já saiu', () => {
    expect(at(config(4, 100, 0), [r(1, 120, 0, 3)])).toBe('p2');
  });

  it('respeita quem foi marcado e segue dali', () => {
    const c = { ...config(3), dealer: { id: 'p2', round: 1 } };
    expect([1, 2].map((n) => at(c, Array(n).fill(r(1, 2, 0))))).toEqual(['p2', 'p0']);
  });

  it('volta uma cadeira ao desfazer para antes da marca', () => {
    expect(at({ ...config(3), dealer: { id: 'p2', round: 1 } }, [])).toBe('p1');
  });

  it('segue a nova ordem da mesa', () => {
    const c = config(3);
    expect(at({ ...c, seats: [c.seats[0]!, c.seats[2]!, c.seats[1]!] }, [r(1, 2, 0)])).toBe('p2');
  });

  it('inclui quem acabou de entrar', () => {
    const c = config(2);
    expect(at({ ...c, seats: [c.seats[0]!, { id: 'novo', name: 'N', joinedAt: 1 }, c.seats[1]!] }, [r(1, 0)])).toBe('novo');
  });
});

describe('entrada no meio da partida', () => {
  const late = (joinedAt: number): Config => {
    const c = config(3);
    return { ...c, seats: [...c.seats, { id: 'novo', name: 'Thomas', joinedAt }] };
  };
  const rounds = [r(48, 91, 27), r(10, 0, 5)];

  it('começa com o maior total da mesa e todas as vidas', () => {
    const g = play(late(2), rounds);
    expect(g.players.at(-1)).toMatchObject({ name: 'Thomas', total: 91, lives: 1, out: false });
    expect(g.players.slice(0, 3)).toEqual(play(config(3), rounds).players);
  });

  it('não usa o total de quem já saiu', () => {
    const g = play({ ...late(1), bursts: 0 }, [r(120, 40, 10)]);
    expect(g.players.at(-1)!.total).toBe(40);
  });

  it('soma as rodadas seguintes e segue as mesmas regras', () => {
    const g = play(late(2), [...rounds, { ...r(1, 0, 2), novo: 20 }]);
    expect(g.outcomes[2]!.burst).toEqual(['novo']);
    expect(g.players.at(-1)).toMatchObject({ total: 91, lives: 0, lastLife: true });
  });

  it('recalcula a entrada quando uma rodada anterior é corrigida', () => {
    const c = correctRound(late(2), rounds, 0, r(48, 61, 27));
    expect(c.game.players.at(-1)!.total).toBe(61);
    expect(c.rounds[0]).not.toHaveProperty('novo');
  });
});

describe('correção de rodada', () => {
  it('muda só os totais quando ninguém sai nem volta', () => {
    const c = correctRound(config(3), [r(10, 0, 20), r(5, 5, 0)], 0, r(30, 0, 20));
    expect(c.game.players.map((p) => p.total)).toEqual([35, 5, 20]);
    expect(c.effects).toEqual([]);
  });

  it('quem volta ao jogo recebe 0 nas rodadas em que não estava', () => {
    const rounds = [r(120, 0, 20), { p1: 4, p2: 0 }];
    const c = correctRound(config(3, 100, 0), rounds, 0, r(12, 0, 20));
    expect(c.rounds[1]).toEqual({ p0: 0, p1: 4, p2: 0 });
    expect(c.game.players[0]).toMatchObject({ total: 12, out: false });
    expect(c.effects).toEqual(['J0 volta ao jogo, com 0 nas rodadas em que não estava.']);
  });

  it('quem sai antes some das rodadas seguintes', () => {
    const c = correctRound(config(3, 100, 0), [r(12, 0, 20), r(1, 2, 0)], 0, r(120, 0, 20));
    expect(c.rounds[1]).toEqual({ p1: 2, p2: 0 });
    expect(c.effects).toEqual(['J0 sai do jogo.']);
  });

  it('se a partida acaba antes, corta as rodadas que sobram', () => {
    const c = correctRound(config(2, 100, 0), [r(1, 0), r(1, 0), r(1, 0)], 0, r(100, 0));
    expect(c.rounds).toHaveLength(1);
    expect(c.effects).toEqual([
      'J0 sai do jogo.',
      'J1 vence a partida.',
      'A partida acaba na rodada 1. As 2 rodadas seguintes serão apagadas.',
    ]);
  });

  it('desfaz uma vitória e a partida continua', () => {
    const c = correctRound(config(2, 100, 0), [r(1, 0), r(100, 0)], 1, r(10, 0));
    expect(c.effects).toEqual(['J0 volta ao jogo.', 'A partida continua.']);
  });
});

/** Cópia fiel da lógica do MatchComponent antigo (Angular), sem DOM. Serve de gabarito. */
function legacy(n: number, limit: number, bursts: number) {
  const maxPoints = limit - 1;
  const players = Array.from({ length: n }, (_, i) => ({
    id: `p${i}`, total: 0, scape: maxPoints as number | '-', hasExploded: false, lifes: bursts, isPlaying: true,
  }));
  type P = (typeof players)[number];
  let winner: string | null = null;
  const exploded = (p: P) => p.total > maxPoints;
  const eliminate = (p: P) => { p.isPlaying = false; p.scape = '-'; };
  const highest = () => players.filter((p) => p.total <= maxPoints).reduce((h, p) => Math.max(h, p.total), 0);
  return {
    players,
    winner: () => winner,
    submit(score: Round) {
      players.filter((p) => p.isPlaying).forEach((p) => {
        p.total += score[p.id]!;
        if (exploded(p)) {
          if (p.lifes == 0) { p.lifes = -1; eliminate(p); }
          else if (p.lifes == 1) { p.hasExploded = true; p.lifes--; }
          else if (p.lifes > 1) p.lifes--;
        }
        if (p.isPlaying) p.scape = maxPoints - p.total;
      });
      const playing = players.filter((p) => p.isPlaying && !exploded(p));
      if (playing.length === 1) {
        players.filter(exploded).forEach(eliminate);
        winner = playing[0]!.id;
      }
      players.filter((p) => p.isPlaying && exploded(p)).forEach((p) => {
        p.total = highest();
        p.scape = maxPoints - p.total;
      });
    },
  };
}

it('joga igual ao app antigo em 20 mil partidas aleatórias', () => {
  let seed = 42;
  const rand = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };
  let wins = 0;
  for (let m = 0; m < 20000; m++) {
    const cfg = config(2 + rand(6), [50, 100, 101, 200][rand(4)], rand(4));
    const old = legacy(cfg.seats.length, cfg.limit, cfg.bursts);
    const rounds: Round[] = [];
    for (let i = 0; i < 200; i++) {
      const alive = old.players.filter((p) => p.isPlaying);
      const round = Object.fromEntries(alive.map((p) => [p.id, rand(4) === 0 ? 0 : rand(cfg.limit * 0.7)]));
      rounds.push(round);
      old.submit(round);
      const now = play(cfg, rounds);
      expect(now.players.map((p) => [p.total, p.out, p.out ? '-' : escape(p, cfg), p.out ? null : p.lives, !p.out && p.lastLife]))
        .toEqual(old.players.map((p) => [p.total, !p.isPlaying, p.scape, p.isPlaying ? p.lifes : null, p.isPlaying && p.hasExploded]));
      if (old.winner()) {
        expect(now.result).toMatchObject({ kind: 'won', winner: { id: old.winner() } });
        wins++;
        break;
      }
      // Casos em que o app antigo travava ou pedia uma rodada solitária: o novo encerra na hora.
      const left = old.players.filter((p) => p.isPlaying).length;
      if (left < 2) {
        expect(now.result.kind).toBe(left === 1 ? 'won' : 'draw');
        break;
      }
      expect(now.result.kind).toBe('playing');
    }
  }
  expect(wins).toBeGreaterThan(15000);
}, 60000);

describe('mesa sem jogadores', () => {
  const empty = { seats: [], limit: 100, bursts: 1 };
  it('não fecha rodada nem indica quem dá as cartas', () => {
    const game = play(empty, []);
    expect(game.result.kind).toBe('playing');
    expect(readRound(game.players, {})).toBeNull();
    expect(dealerAt(empty, game)).toBe('');
  });
});
