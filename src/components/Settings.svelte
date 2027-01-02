<script lang="ts">
  import { highestTotal } from '../lib/game';
  import { match, newId } from '../lib/match.svelte';

  let { onclose }: { onclose: () => void } = $props();

  // Rascunho próprio: fechar sem salvar não muda nada.
  let seats = $state(match.config.seats.map((s) => ({ ...s })));
  let limit = $state<number | null>(match.config.limit);
  let bursts = $state(match.config.bursts);
  let newName = $state('');
  let dealerId = $state(match.dealerId);

  /** Linha sendo arrastada. A lista só muda ao soltar; até lá, tudo é deslocamento visual. */
  let drag = $state<{ from: number; to: number; startY: number; dy: number; pitch: number } | null>(null);

  function grab(e: PointerEvent, from: number) {
    const handle = e.currentTarget as HTMLElement;
    const row = handle.closest('li')!;
    handle.setPointerCapture(e.pointerId);
    drag = { from, to: from, startY: e.clientY, dy: 0, pitch: row.offsetHeight + 6 };
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    drag.dy = e.clientY - drag.startY;
    drag.to = Math.max(0, Math.min(seats.length - 1, drag.from + Math.round(drag.dy / drag.pitch)));
  }
  function drop() {
    if (drag) reorder(drag.from, drag.to);
    drag = null;
  }
  function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= seats.length) return;
    seats.splice(to, 0, ...seats.splice(from, 1));
  }
  function nudge(e: KeyboardEvent, i: number) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    reorder(i, i + step);
    requestAnimationFrame(() => handle.focus());
  }
  const offset = (i: number) => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (i > drag.from && i <= drag.to) return -drag.pitch;
    if (i < drag.from && i >= drag.to) return drag.pitch;
    return 0;
  };

  const isOut = (id: string) => !match.over && !!match.game.players.find((p) => p.id === id)?.out;
  const dealers = $derived(seats.filter((s) => !isOut(s.id)));

  const cleaned = $derived({
    seats: seats.map((s) => ({ ...s, name: s.name.trim() })),
    limit: limit ?? 0,
    bursts,
    dealer: {
      id: dealers.some((s) => s.id === dealerId) ? dealerId : (dealers[0]?.id ?? ''),
      round: match.rounds.length,
    },
  });
  const problem = $derived.by(() => {
    if (seats.length < 2) return 'Adicione pelo menos dois jogadores.';
    if (cleaned.seats.some((s) => !s.name)) return 'Há um jogador sem nome.';
    if (!Number.isInteger(limit) || cleaned.limit < 2) return 'O limite precisa ser um número inteiro a partir de 2.';
    return null;
  });
  const restarts = $derived(match.rounds.length > 0 && match.needsRestart(cleaned));

  /** Aviso de quem entra no meio, inclusive o nome ainda não adicionado. */
  const joining = $derived.by(() => {
    if (!match.rounds.length || match.over || restarts) return '';
    const names = seats.filter((s) => !match.config.seats.some((c) => c.id === s.id)).map((s) => s.name.trim());
    if (newName.trim()) names.push(newName.trim());
    if (!names.length) return '';
    const who = new Intl.ListFormat('pt-BR').format(names);
    return `${who} ${names.length > 1 ? 'entram' : 'entra'} com ${highestTotal(match.game.players)}, o maior total da mesa.`;
  });

  function add() {
    const name = newName.trim();
    if (!name) return;
    seats.push({ id: newId(), name });
    newName = '';
  }

  function save(e: SubmitEvent) {
    e.preventDefault();
    // Um nome digitado e não adicionado entra junto.
    add();
    if (problem) return;
    match.configure($state.snapshot(cleaned));
    onclose();
  }

  let dialog: HTMLDialogElement;
  const open = (node: HTMLDialogElement) => {
    dialog = node;
    node.showModal();
  };

  /** Clicar fora fecha sem salvar. O toque precisa começar fora: selecionar um nome e soltar lá não conta. */
  let fromOutside = false;
  const outside = (e: MouseEvent) => {
    const box = dialog.getBoundingClientRect();
    return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  };
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Esc e Cancelar fazem o mesmo) -->
<dialog
  {@attach open}
  {onclose}
  onpointerdown={(e) => (fromOutside = e.target === dialog && outside(e))}
  onclick={(e) => fromOutside && e.target === dialog && outside(e) && dialog.close()}
  aria-labelledby="settings-title"
>
  <form onsubmit={save}>
    <h2 id="settings-title">Ajustes</h2>

    <fieldset>
      <legend>Jogadores</legend>
      <ul>
        {#each seats as s, i (s.id)}
          <li
            class={{ dragging: drag?.from === i, sliding: drag && drag.from !== i }}
            style:transform={drag ? `translateY(${offset(i)}px)` : null}
          >
            <button
              type="button"
              class="handle"
              aria-label="Mover {s.name}. Arraste ou use as setas."
              onpointerdown={(e) => grab(e, i)}
              onpointermove={move}
              onpointerup={drop}
              onpointercancel={() => (drag = null)}
              onkeydown={(e) => nudge(e, i)}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5h12M2 11h12" /></svg>
            </button>
            <input class="field" bind:value={s.name} maxlength="24" aria-label="Nome do jogador {i + 1}" />
            <button type="button" class="square" aria-label="Remover {s.name}" onclick={() => seats.splice(i, 1)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" /></svg>
            </button>
          </li>
        {/each}
        <li>
          <input
            class="field"
            bind:value={newName}
            maxlength="24"
            placeholder="Nome do novo jogador"
            aria-label="Nome do novo jogador"
            onkeydown={(e) => {
              if (e.key !== 'Enter' || !newName.trim()) return;
              e.preventDefault();
              add();
            }}
          />
          <button type="button" class="square add" aria-label="Adicionar jogador" onclick={add}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>
          </button>
        </li>
      </ul>
    </fieldset>

    {#if dealers.length}
    <div class="rule">
      <label for="dealer">Dá as cartas agora</label>
      <select id="dealer" class="field" value={cleaned.dealer.id} onchange={(e) => (dealerId = e.currentTarget.value)}>
        {#each dealers as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
      </select>
      <p>Depois, segue a ordem dos jogadores.</p>
    </div>
    {/if}

    <div class="rule">
      <label for="limit">Limite de pontos</label>
      <input id="limit" class="field number" type="number" inputmode="numeric" min="2" max="9999" bind:value={limit} />
      <p>Quem chega a {limit ?? '…'} estoura.</p>
    </div>

    <div class="rule">
      <span id="bursts-label">Limite de estouros</span>
      <div class="stepper" role="group" aria-labelledby="bursts-label">
        <button type="button" class="square" aria-label="Menos" disabled={bursts <= 0} onclick={() => bursts--}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12" /></svg>
        </button>
        <output>{bursts}</output>
        <button type="button" class="square" aria-label="Mais" disabled={bursts >= 5} onclick={() => bursts++}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>
        </button>
      </div>
      <p>{bursts === 0 ? 'Quem estoura já sai.' : `Quem estoura pela ${bursts + 1}ª vez sai.`}</p>
    </div>

    <p class={['note', { problem: problem && seats.length }]} role="status">
      {problem ?? (restarts ? 'Essa mudança encerra a partida atual e começa outra.' : joining)}
    </p>
    <div class="actions">
      <button type="button" class="btn btn-quiet" onclick={onclose}>Cancelar</button>
      <button class="btn btn-main" disabled={!!problem && !newName.trim()}>{restarts ? 'Salvar e recomeçar' : 'Salvar'}</button>
    </div>
  </form>
</dialog>

<style>
  form {
    display: grid;
    gap: 22px;
  }
  legend,
  .rule > label,
  .rule > span {
    padding: 0;
    font-weight: 650;
  }
  ul {
    display: grid;
    gap: 6px;
    margin-top: 8px;
    list-style: none;
  }
  li {
    display: flex;
    gap: 6px;
  }
  li.dragging {
    position: relative;
    z-index: 1;
  }
  li.dragging .field {
    border-color: var(--table);
    box-shadow: 0 6px 18px rgb(3 32 29 / 0.28);
  }
  li.sliding {
    transition: transform 200ms var(--glide);
  }
  .handle {
    display: grid;
    flex: none;
    place-items: center;
    width: 34px;
    margin-left: -8px;
    padding: 0;
    border-radius: 8px;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .handle svg {
    width: 18px;
    fill: none;
    stroke: #56706d;
    stroke-width: 2;
    stroke-linecap: round;
  }
  select.field {
    width: 140px;
  }
  .field {
    flex: 1;
    min-width: 0;
    height: 46px;
    padding: 0 14px;
    border: 1.5px solid #a9c2be;
    border-radius: 10px;
    font-size: 17px;
    background: var(--card);
  }
  .field::placeholder {
    color: #56706d;
  }
  .square {
    display: grid;
    flex: none;
    place-items: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border-radius: 10px;
    background: #e3eeec;
  }
  .square:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .square svg {
    width: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .add {
    color: var(--on-table);
    background: var(--table);
  }
  .rule {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: 12px;
  }
  .rule p {
    grid-column: 1;
    margin-top: -8px;
    font-size: 15px;
    color: var(--ink-soft);
  }
  .number {
    width: 140px;
    text-align: center;
    font-weight: 650;
  }
  .stepper {
    display: flex;
    align-items: center;
  }
  .stepper output {
    width: 48px;
    text-align: center;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }
  .note:empty {
    display: none;
  }
  .note {
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 15px;
    background: #ffedc2;
  }
  .note.problem {
    background: #fdd9d5;
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1.6fr;
    gap: 8px;
  }
  .btn:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
