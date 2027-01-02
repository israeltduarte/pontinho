import { prefersReducedMotion } from 'svelte/motion';
import { unlockAudio } from './audio';
import { drawFinale } from './finale-draw';
import { archive } from './history';
import { correctRound, dealerAt, play, readRound, type Config, type Outcome, type Round } from './game';

const STORAGE_KEY = 'pontinho:v1';
/** Fila de estouros, em ms. Com muitos na mesma rodada, tudo encolhe para caber em QUEUE_MS. */
const BURST_STEP = 850;
const BURST_HOLD = 1500;
/** Quem é eliminado estoura, espera e só então a carta cai. */
const FALL_AFTER = 800;
const FALL_STEP = 2000;
const FALL_HOLD = 1300;
const QUEUE_MS = 7500;
const MAX_DIGITS = 4;

/** A mesa inteira: é o que fica salvo no aparelho e o que vai para quem assiste. */
export interface Table {
  config: Config;
  rounds: Round[];
  draft: Record<string, string>;
  /** Quando a partida terminou. */
  endedAt?: string;
  /** Comemoração sorteada, para quem assiste ver a mesma. */
  finale?: number;
}

/** randomUUID só existe em HTTPS; o app também é aberto pelo IP da rede local. */
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const defaults = (): Table => ({
  config: { seats: [], limit: 100, bursts: 1 },
  rounds: [],
  draft: {},
});

function load(): Table {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '') as Table;
    if (saved.config.seats.length >= 2 && Array.isArray(saved.rounds) && saved.draft) return saved;
  } catch {
    // Nada salvo, ou salvo em formato inválido: começa do zero.
  }
  return defaults();
}

class Match {
  #initial = load();
  config = $state.raw(this.#initial.config);
  rounds = $state.raw(this.#initial.rounds);
  draft = $state(this.#initial.draft);
  endedAt = $state(this.#initial.endedAt);
  finale = $state(this.#initial.finale);
  /** Só assiste à mesa de outro aparelho: não edita nem salva. */
  watching = $state(false);
  activeId = $state<string | null>(null);
  /** O próximo dígito substitui o valor do campo, em vez de completar. */
  #replace = false;
  /** Resultado da rodada recém-fechada, enquanto a animação do estouro acontece. */
  reveal = $state.raw<Outcome | null>(null);
  /** Quantos estouros da fila já apareceram. */
  #shown = $state(0);
  /** Eliminados desta rodada cuja carta já caiu. */
  fallen = $state.raw<string[]>([]);
  #timers: ReturnType<typeof setTimeout>[] = [];
  /** A vitória acabou de acontecer e a comemoração ainda não terminou. */
  celebrating = $state(false);

  game = $derived(play(this.config, this.rounds));
  alive = $derived(this.game.players.filter((p) => !p.out));
  pending = $derived(readRound(this.game.players, this.draft));
  over = $derived(this.game.result.kind !== 'playing');
  /** Fim de jogo já visível, depois da animação do último estouro. */
  finished = $derived(this.over && !this.reveal && !this.celebrating);
  dealerId = $derived(dealerAt(this.config, this.game));
  /** Jogadores como estavam antes da rodada em animação. */
  #before = $derived(this.reveal ? play(this.config, this.rounds.slice(0, -1)).players : []);

  constructor() {
    this.#focusFirst();
  }

  /** Campo vazio que o app vai contar como 0. */
  isInferred = (id: string) => this.pending !== null && id in this.pending && !this.draft[id];

  isBursting = (id: string) =>
    (this.reveal?.burst.slice(0, this.#shown) ?? []).includes(id) && !this.fallen.includes(id);

  /** Quem estourou mas ainda espera a vez na fila: segue como estava, com os pontos da rodada à parte. */
  waiting(id: string) {
    if (!this.reveal?.burst.slice(this.#shown).includes(id)) return null;
    return { player: this.#before.find((p) => p.id === id)!, points: this.rounds.at(-1)![id]! };
  }

  type(id: string, text: string) {
    const digits = text.replace(/\D/g, '').slice(0, MAX_DIGITS);
    this.draft[id] = digits && String(Number(digits));
    this.#replace = false;
  }

  activate(id: string | null) {
    this.activeId = id;
    this.#replace = true;
  }

  press(digit: string) {
    if (!this.activeId) return;
    const current = this.#replace ? '' : (this.draft[this.activeId] ?? '');
    this.type(this.activeId, current + digit);
  }

  erase() {
    if (this.activeId) this.type(this.activeId, (this.draft[this.activeId] ?? '').slice(0, -1));
  }

  /** Fecha a rodada se ela está completa; senão, vai para o próximo campo vazio. */
  advance() {
    if (this.over) return;
    if (this.pending) return this.#closeRound(this.pending);
    const from = this.alive.findIndex((p) => p.id === this.activeId);
    const order = [...this.alive.slice(from + 1), ...this.alive.slice(0, from + 1)];
    this.activate(order.find((p) => !this.draft[p.id])?.id ?? null);
  }

  #closeRound(round: Round) {
    unlockAudio();
    this.rounds = [...this.rounds, round];
    this.draft = {};
    this.#stampEnd();
    if (this.game.result.kind === 'won') this.finale = drawFinale();
    this.#focusFirst();
    this.#celebrateRound();
  }

  /** Anima a rodada que acabou de entrar. */
  #celebrateRound() {
    const outcome = this.game.outcomes.at(-1)!;
    this.#setReveal(outcome.burst.length ? outcome : null);
    this.celebrating = this.game.result.kind === 'won' && !prefersReducedMotion.current;
  }

  /** Tira a última rodada e devolve os pontos aos campos, para corrigir. */
  undo() {
    const last = this.rounds.at(-1);
    if (!last) return;
    this.#setReveal(null);
    this.rounds = this.rounds.slice(0, -1);
    this.#clampJoins();
    this.draft = Object.fromEntries(Object.entries(last).map(([id, n]) => [id, String(n)]));
    this.#stampEnd();
    this.#focusFirst();
  }

  correct(index: number, fixed: Round) {
    this.#setReveal(null);
    this.rounds = correctRound(this.config, this.rounds, index, fixed).rounds;
    this.#clampJoins();
    this.#stampEnd();
    const alive = new Set(this.over ? [] : this.alive.map((p) => p.id));
    this.draft = Object.fromEntries(Object.entries(this.draft).filter(([id]) => alive.has(id)));
    this.#focusFirst();
  }

  /** Passa a vez de dar as cartas; as próximas rodadas seguem a ordem da mesa a partir daqui. */
  deal(id: string) {
    if (this.over || this.watching || !this.alive.some((p) => p.id === id)) return;
    this.config = { ...this.config, dealer: { id, round: this.rounds.length } };
  }

  /** Muda a cadeira de um jogador. Quem dá as cartas agora continua dando. */
  move(id: string, to: number) {
    if (this.over || this.watching) return;
    const seats = [...this.config.seats];
    const from = seats.findIndex((s) => s.id === id);
    if (from < 0 || from === to) return;
    const dealer = { id: this.dealerId, round: this.rounds.length };
    seats.splice(to, 0, ...seats.splice(from, 1));
    // A carta muda de lugar na página, e a queda de quem acabou de sair tocaria de novo.
    this.fallen = [];
    this.config = { ...this.config, seats, dealer };
  }

  restart(played = this.config) {
    archive({ savedAt: this.endedAt ?? new Date().toISOString(), config: played, rounds: this.rounds });
    this.#setReveal(null);
    // A vez de dar as cartas continua de uma partida para a outra.
    this.config = { ...this.config, dealer: { id: this.dealerId, round: 0 } };
    this.rounds = [];
    this.endedAt = undefined;
    this.#clampJoins();
    this.draft = {};
    this.#focusFirst();
  }

  /** Trocar nomes ou acrescentar alguém não mexe na partida. O resto exige recomeçar. */
  needsRestart(next: Config): boolean {
    const { limit, bursts, seats } = this.config;
    const removed = seats.some((s) => !next.seats.some((n) => n.id === s.id));
    const added = next.seats.length > seats.length;
    return next.limit !== limit || next.bursts !== bursts || removed || (added && this.over);
  }

  configure(next: Config) {
    const restart = this.needsRestart(next);
    const played = this.config;
    const known = new Set(played.seats.map((s) => s.id));
    const joinedAt = this.rounds.length;
    this.config = { ...next, seats: next.seats.map((s) => (known.has(s.id) || !joinedAt ? s : { ...s, joinedAt })) };
    this.#setReveal(null);
    if (restart) this.restart(played);
    else if (!this.alive.some((p) => p.id === this.activeId)) this.#focusFirst();
  }

  table = (): Table => ({
    config: this.config,
    rounds: this.rounds,
    draft: $state.snapshot(this.draft),
    ...(this.endedAt && { endedAt: this.endedAt }),
    ...(this.over && this.finale !== undefined && { finale: this.finale }),
  });

  /** Mostra a mesa de outro aparelho. Uma rodada nova entra com as mesmas animações de lá. */
  follow(next: Table) {
    const game = play(next.config, next.rounds);
    const first = !this.watching;
    this.watching = true;
    this.activeId = null;
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const unchanged = !first && same([next.config, next.rounds], [this.config, this.rounds]);
    const oneMore = !first && same([next.config, next.rounds.slice(0, -1)], [this.config, this.rounds]);
    this.draft = game.result.kind === 'playing' ? (next.draft ?? {}) : {};
    this.endedAt = next.endedAt;
    this.finale = next.finale;
    if (unchanged) return;
    this.config = next.config;
    this.rounds = next.rounds;
    if (oneMore) this.#celebrateRound();
    else this.#setReveal(null);
  }

  save() {
    if (this.watching) return;
    const data = this.table();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Navegação privada ou sem espaço: a partida segue só na memória.
    }
  }

  #stampEnd() {
    this.endedAt = this.over ? (this.endedAt ?? new Date().toISOString()) : undefined;
  }

  /** Se as rodadas diminuem, quem entrou depois passa a entrar na rodada atual. */
  #clampJoins() {
    const n = this.rounds.length;
    if (!this.config.seats.some((s) => (s.joinedAt ?? 0) > n)) return;
    this.config = {
      ...this.config,
      seats: this.config.seats.map((s) => ((s.joinedAt ?? 0) > n ? { ...s, joinedAt: n } : s)),
    };
  }

  #focusFirst() {
    this.activate(this.over ? null : (this.alive[0]?.id ?? null));
  }

  #setReveal(outcome: Outcome | null) {
    this.#timers.forEach(clearTimeout);
    this.#timers = [];
    this.celebrating = false;
    this.fallen = [];
    this.#shown = outcome ? 1 : 0;
    this.reveal = outcome;
    if (!outcome) return;

    const events: [at: number, run: () => void][] = [];
    let at = 0;
    let end = 0;
    outcome.burst.forEach((id, i) => {
      events.push([at, () => (this.#shown = i + 1)]);
      if (outcome.alive.includes(id)) {
        end = at + BURST_HOLD;
        at += BURST_STEP;
      } else {
        events.push([at + FALL_AFTER, () => (this.fallen = [...this.fallen, id])]);
        end = at + FALL_AFTER + FALL_HOLD;
        at += FALL_STEP;
      }
    });
    events.push([end, () => (this.reveal = null)]);
    const pace = Math.min(1, QUEUE_MS / end);
    this.#timers = events.map(([when, run]) => setTimeout(run, when * pace));
  }
}

export const match = new Match();
