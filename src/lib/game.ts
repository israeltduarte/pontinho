/** Regras do Pontinho. Funções puras: a partida é sempre recalculada a partir das rodadas. */

export interface Seat {
  id: string;
  name: string;
}

export interface Config {
  seats: Seat[];
  /** Quem chega a este total estoura. */
  limit: number;
  /** Quantos estouros cada um aguenta antes de sair no seguinte. */
  bursts: number;
}

/** Pontos de uma rodada, por id de jogador. Quem já saiu não aparece. */
export type Round = Record<string, number>;

export interface Player extends Seat {
  total: number;
  /** Estouros que ainda aguenta. */
  lives: number;
  out: boolean;
  /** Já estourou e não aguenta outro. */
  lastLife: boolean;
}

export interface Outcome {
  /** Totais antes de quem estourou voltar para o maior total válido. */
  rawTotals: Record<string, number>;
  burst: string[];
}

export type Result = { kind: 'playing' } | { kind: 'won'; winner: Player } | { kind: 'draw' };

export interface Game {
  players: Player[];
  outcomes: Outcome[];
  result: Result;
}

/** Maior total que ainda não estoura. */
export const maxSafe = (config: Config) => config.limit - 1;

/** Quanto o jogador ainda pode fazer sem estourar. */
export const escape = (player: Player, config: Config) => maxSafe(config) - player.total;

export function play(config: Config, rounds: Round[]): Game {
  const game: Game = {
    players: config.seats.map((seat) => ({
      ...seat,
      total: 0,
      lives: config.bursts,
      out: false,
      lastLife: false,
    })),
    outcomes: [],
    result: { kind: 'playing' },
  };
  for (const round of rounds) {
    if (game.result.kind !== 'playing') break;
    applyRound(game, round, maxSafe(config));
  }
  return game;
}

function applyRound(game: Game, round: Round, max: number): void {
  const inRound = game.players.filter((p) => !p.out);
  for (const p of inRound) p.total += round[p.id] ?? 0;

  const burst = inRound.filter((p) => p.total > max);
  const safe = inRound.filter((p) => p.total <= max);
  game.outcomes.push({
    rawTotals: Object.fromEntries(inRound.map((p) => [p.id, p.total])),
    burst: burst.map((p) => p.id),
  });

  // Só um ficou abaixo do limite: ele vence, mesmo que os outros ainda tivessem vidas.
  const soleSafe = safe.length === 1;
  const highestSafe = Math.max(0, ...safe.map((p) => p.total));

  for (const p of burst) {
    if (soleSafe || p.lives === 0) {
      p.out = true;
      p.lastLife = false;
    } else {
      p.lives -= 1;
      p.lastLife = p.lives === 0;
      p.total = highestSafe;
    }
  }

  const alive = game.players.filter((p) => !p.out);
  if (alive.length === 1) game.result = { kind: 'won', winner: alive[0]! };
  else if (alive.length === 0) game.result = { kind: 'draw' };
}

/**
 * Transforma o que foi digitado em rodada, ou null se ainda falta alguém.
 * Se todos fizeram pontos e só um campo está vazio, esse jogador bateu: vale 0.
 */
export function readRound(players: Player[], draft: Record<string, string>): Round | null {
  const alive = players.filter((p) => !p.out);
  const blank = alive.filter((p) => !draft[p.id]);
  const othersScored = alive.every((p) => !draft[p.id] || Number(draft[p.id]) > 0);
  const canInfer = blank.length === 1 && alive.length > 1 && othersScored;
  if (blank.length > 0 && !canInfer) return null;
  return Object.fromEntries(alive.map((p) => [p.id, Number(draft[p.id] || 0)]));
}
