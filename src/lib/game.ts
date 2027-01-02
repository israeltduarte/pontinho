/** Regras do Pontinho. Funções puras: a partida é sempre recalculada a partir das rodadas. */

export interface Seat {
  id: string;
  name: string;
  /** Quantas rodadas já tinham fechado quando entrou. Vazio para quem está desde o começo. */
  joinedAt?: number;
}

export interface Config {
  seats: Seat[];
  /** Quem chega a este total estoura. */
  limit: number;
  /** Quantos estouros cada um aguenta antes de sair no seguinte. */
  bursts: number;
  /** Quem deu as cartas em certa rodada (0 é a primeira); as outras seguem a ordem da mesa. */
  dealer?: { id: string; round: number };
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
  /** Quem segue no jogo depois da rodada. */
  alive: string[];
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
  const game: Game = { players: [], outcomes: [], result: { kind: 'playing' } };
  let waiting = config.seats;
  /** Quem entra no meio começa com o maior total da mesa. */
  const seat = (ready: (joinedAt: number) => boolean) => {
    const total = highestTotal(game.players);
    const out = game.result.kind !== 'playing';
    const joining = waiting.filter((s) => ready(s.joinedAt ?? 0));
    waiting = waiting.filter((s) => !joining.includes(s));
    game.players.push(...joining.map((s) => ({ ...s, total, lives: config.bursts, out, lastLife: false })));
  };

  for (const [i, round] of rounds.entries()) {
    if (game.result.kind !== 'playing') break;
    seat((joinedAt) => joinedAt <= i);
    applyRound(game, round, maxSafe(config));
  }
  seat(() => true);

  const order = config.seats.map((s) => s.id);
  game.players.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return game;
}

/** Maior total entre quem ainda joga. */
export const highestTotal = (players: Player[]) =>
  Math.max(0, ...players.filter((p) => !p.out).map((p) => p.total));

function applyRound(game: Game, round: Round, max: number): void {
  const inRound = game.players.filter((p) => !p.out);
  for (const p of inRound) p.total += round[p.id] ?? 0;

  const burst = inRound.filter((p) => p.total > max);
  const safe = inRound.filter((p) => p.total <= max);
  const rawTotals = Object.fromEntries(inRound.map((p) => [p.id, p.total]));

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
  game.outcomes.push({ rawTotals, burst: burst.map((p) => p.id), alive: alive.map((p) => p.id) });
  if (alive.length === 1) game.result = { kind: 'won', winner: alive[0]! };
  else if (alive.length === 0) game.result = { kind: 'draw' };
}

/**
 * Transforma o que foi digitado em rodada, ou null se ainda falta alguém.
 * Se todos fizeram pontos e só um campo está vazio, esse jogador bateu: vale 0.
 */
export function readRound(players: Player[], draft: Record<string, string>): Round | null {
  const alive = players.filter((p) => !p.out);
  if (!alive.length) return null;
  const blank = alive.filter((p) => !draft[p.id]);
  const othersScored = alive.every((p) => !draft[p.id] || Number(draft[p.id]) > 0);
  const canInfer = blank.length === 1 && alive.length > 1 && othersScored;
  if (blank.length > 0 && !canInfer) return null;
  return Object.fromEntries(alive.map((p) => [p.id, Number(draft[p.id] || 0)]));
}

export interface Correction {
  rounds: Round[];
  game: Game;
  /** O que muda além dos totais, em frases para mostrar antes de salvar. */
  effects: string[];
}

/**
 * Troca os pontos de uma rodada e refaz a partida a partir dela.
 * Quem volta ao jogo entra com 0 nas rodadas em que não estava; se a partida acaba antes, as rodadas que sobram saem.
 */
export function correctRound(config: Config, rounds: Round[], index: number, fixed: Round): Correction {
  const before = play(config, rounds);
  const replaced = rounds.map((round, i) => (i === index ? fixed : round));
  const game = play(config, replaced);
  const next = game.outcomes.map(({ rawTotals }, i) =>
    Object.fromEntries(Object.keys(rawTotals).map((id) => [id, replaced[i]![id] ?? 0])),
  );

  const effects: string[] = [];
  for (const now of game.players) {
    const wasOut = before.players.find((p) => p.id === now.id)!.out;
    if (wasOut === now.out) continue;
    if (now.out) {
      effects.push(`${now.name} sai do jogo.`);
      continue;
    }
    const filled = next.some((round, i) => now.id in round && !(now.id in replaced[i]!));
    effects.push(`${now.name} volta ao jogo${filled ? ', com 0 nas rodadas em que não estava' : ''}.`);
  }
  const winner = (g: Game) => (g.result.kind === 'won' ? g.result.winner : null);
  const [old, current] = [winner(before), winner(game)];
  if (current && current.id !== old?.id) effects.push(`${current.name} vence a partida.`);
  else if (game.result.kind === 'draw' && before.result.kind !== 'draw') effects.push('A partida termina empatada.');
  else if (game.result.kind === 'playing' && before.result.kind !== 'playing') effects.push('A partida continua.');
  const dropped = rounds.length - next.length;
  if (dropped) {
    effects.push(`A partida acaba na rodada ${next.length}. ${dropped === 1 ? 'A rodada seguinte será apagada' : `As ${dropped} rodadas seguintes serão apagadas`}.`);
  }
  return { rounds: next, game, effects };
}

/** Quem dá as cartas na rodada `round`: anda uma cadeira por rodada e pula quem já saiu. */
export function dealerAt(config: Config, game: Game, round = game.outcomes.length): string {
  const order = config.seats.map((s) => s.id);
  if (!order.length) return '';
  const anchor = config.dealer && order.includes(config.dealer.id) ? config.dealer : { id: order[0]!, round: 0 };
  const over = game.result.kind !== 'playing';
  /** Depois da rodada `i`; no fim da partida todos voltam a contar, porque a próxima mão é de um jogo novo. */
  const seated = (id: string, i: number) =>
    (over && i === game.outcomes.length - 1) ||
    game.outcomes[i]!.alive.includes(id) ||
    config.seats.find((s) => s.id === id)!.joinedAt === i + 1;
  const step = (from: string, direction: 1 | -1, allowed: (id: string) => boolean) => {
    const at = order.indexOf(from);
    for (let n = 1; n <= order.length; n++) {
      const id = order[(at + direction * n + order.length * n) % order.length]!;
      if (allowed(id)) return id;
    }
    return from;
  };

  let id = anchor.id;
  for (let i = anchor.round; i < round; i++) id = step(id, 1, (next) => seated(next, i));
  for (let i = anchor.round; i > round; i--) id = step(id, -1, (next) => i < 2 || !game.outcomes[i - 2] || seated(next, i - 2));
  // Uma correção pode ter tirado do jogo quem estava marcado.
  if (!over && game.players.find((p) => p.id === id)?.out) {
    id = step(id, 1, (next) => !game.players.find((p) => p.id === next)?.out);
  }
  return id;
}
