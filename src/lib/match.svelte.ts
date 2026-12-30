import { correctRound, play, readRound, type Config, type Outcome, type Round, type Seat } from './game';

const STORAGE_KEY = 'pontinho:v1';
/** Partidas encerradas por "Novo jogo", da mais antiga para a mais nova. */
const HISTORY_KEY = 'pontinho:historico';
/** Tempo em que o último estouro fica na tela antes de os totais caírem para o valor final. */
const REVEAL_MS = 1500;
/** Intervalo entre um estouro e o próximo; encolhe para a fila toda não passar de QUEUE_MS. */
const STEP_MS = 850;
const QUEUE_MS = 2600;
const MAX_DIGITS = 4;

interface Saved {
  config: Config;
  rounds: Round[];
  draft: Record<string, string>;
}

const seat = (name: string): Seat => ({ id: newId(), name });

/** randomUUID só existe em HTTPS; o app também é aberto pelo IP da rede local. */
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const defaults = (): Saved => ({
  config: { seats: ['Israel', 'Gabrielle', 'Clarissa', 'Bernardo'].map(seat), limit: 100, bursts: 1 },
  rounds: [],
  draft: {},
});

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '') as Saved;
    if (saved.config.seats.length >= 2 && Array.isArray(saved.rounds) && saved.draft) return saved;
  } catch {
    // Nada salvo, ou salvo em formato inválido: começa do zero.
  }
  return defaults();
}

function archive(config: Config, rounds: Round[]) {
  if (!rounds.length) return;
  try {
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as unknown[];
    history.push({ savedAt: new Date().toISOString(), config, rounds });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Sem espaço ou navegação privada: segue sem arquivar.
  }
}

class Match {
  #initial = load();
  config = $state.raw(this.#initial.config);
  rounds = $state.raw(this.#initial.rounds);
  draft = $state(this.#initial.draft);
  activeId = $state<string | null>(null);
  /** O próximo dígito substitui o valor do campo, em vez de completar. */
  #replace = false;
  /** Resultado da rodada recém-fechada, enquanto a animação do estouro acontece. */
  reveal = $state.raw<Outcome | null>(null);
  /** Quantos estouros da fila já apareceram. */
  #shown = $state(0);
  #timer: ReturnType<typeof setTimeout> | undefined;

  game = $derived(play(this.config, this.rounds));
  alive = $derived(this.game.players.filter((p) => !p.out));
  pending = $derived(readRound(this.game.players, this.draft));
  over = $derived(this.game.result.kind !== 'playing');
  /** Fim de jogo já visível, depois da animação do último estouro. */
  finished = $derived(this.over && !this.reveal);
  /** Jogadores como estavam antes da rodada em animação. */
  #before = $derived(this.reveal ? play(this.config, this.rounds.slice(0, -1)).players : []);

  constructor() {
    this.#focusFirst();
  }

  /** Campo vazio que o app vai contar como 0. */
  isInferred = (id: string) => this.pending !== null && id in this.pending && !this.draft[id];

  isBursting = (id: string) => (this.reveal?.burst.slice(0, this.#shown) ?? []).includes(id);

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
    this.rounds = [...this.rounds, round];
    this.draft = {};
    this.#focusFirst();
    const outcome = this.game.outcomes.at(-1)!;
    this.#setReveal(outcome.burst.length ? outcome : null);
  }

  /** Tira a última rodada e devolve os pontos aos campos, para corrigir. */
  undo() {
    const last = this.rounds.at(-1);
    if (!last) return;
    this.#setReveal(null);
    this.rounds = this.rounds.slice(0, -1);
    this.#clampJoins();
    this.draft = Object.fromEntries(Object.entries(last).map(([id, n]) => [id, String(n)]));
    this.#focusFirst();
  }

  correct(index: number, fixed: Round) {
    this.#setReveal(null);
    this.rounds = correctRound(this.config, this.rounds, index, fixed).rounds;
    this.#clampJoins();
    const alive = new Set(this.over ? [] : this.alive.map((p) => p.id));
    this.draft = Object.fromEntries(Object.entries(this.draft).filter(([id]) => alive.has(id)));
    this.#focusFirst();
  }

  restart(played = this.config) {
    archive(played, this.rounds);
    this.#setReveal(null);
    this.rounds = [];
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
  }

  save() {
    const data: Saved = { config: this.config, rounds: this.rounds, draft: $state.snapshot(this.draft) };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Navegação privada ou sem espaço: a partida segue só na memória.
    }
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
    clearTimeout(this.#timer);
    this.reveal = outcome;
    this.#shown = 1;
    if (!outcome) return;
    const step = Math.min(STEP_MS, QUEUE_MS / outcome.burst.length);
    const advance = () => {
      if (this.#shown < outcome.burst.length) {
        this.#shown += 1;
        schedule();
      } else this.reveal = null;
    };
    const schedule = () => {
      this.#timer = setTimeout(advance, this.#shown < outcome.burst.length ? step : REVEAL_MS);
    };
    schedule();
  }
}

export const match = new Match();
