import { play, readRound, type Config, type Outcome, type Round, type Seat } from './game';

const STORAGE_KEY = 'pontinho:v1';
/** Tempo em que o estouro fica na tela antes de o total cair para o valor final. */
const REVEAL_MS = 1500;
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
  #timer: ReturnType<typeof setTimeout> | undefined;

  game = $derived(play(this.config, this.rounds));
  alive = $derived(this.game.players.filter((p) => !p.out));
  pending = $derived(readRound(this.game.players, this.draft));
  over = $derived(this.game.result.kind !== 'playing');

  constructor() {
    this.#focusFirst();
  }

  /** Campo vazio que o app vai contar como 0. */
  isInferred = (id: string) => this.pending !== null && !this.draft[id];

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
    this.draft = Object.fromEntries(Object.entries(last).map(([id, n]) => [id, String(n)]));
    this.#focusFirst();
  }

  restart() {
    this.#setReveal(null);
    this.rounds = [];
    this.draft = {};
    this.#focusFirst();
  }

  /** Trocar só nomes ou a ordem não mexe na partida. O resto exige recomeçar. */
  needsRestart(next: Config): boolean {
    const ids = (c: Config) => c.seats.map((s) => s.id).sort().join();
    const { limit, bursts } = this.config;
    return next.limit !== limit || next.bursts !== bursts || ids(next) !== ids(this.config);
  }

  configure(next: Config) {
    const restart = this.needsRestart(next);
    this.config = next;
    if (restart) this.restart();
  }

  save() {
    const data: Saved = { config: this.config, rounds: this.rounds, draft: $state.snapshot(this.draft) };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Navegação privada ou sem espaço: a partida segue só na memória.
    }
  }

  #focusFirst() {
    this.activate(this.over ? null : (this.alive[0]?.id ?? null));
  }

  #setReveal(outcome: Outcome | null) {
    clearTimeout(this.#timer);
    this.reveal = outcome;
    if (outcome) this.#timer = setTimeout(() => (this.reveal = null), REVEAL_MS);
  }
}

export const match = new Match();
