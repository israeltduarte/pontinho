<script lang="ts">
  import Chart from './Chart.svelte';
  import { play } from '../lib/game';
  import {
    loadAliases,
    loadHistory,
    mergeNames,
    playedTogether,
    ranking,
    splitName,
    storeAliases,
    storeHistory,
    type Aliases,
    type PastMatch,
  } from '../lib/history';
  import { match } from '../lib/match.svelte';

  let { onclose }: { onclose: () => void } = $props();
  const open = (node: HTMLDialogElement) => {
    node.showModal();
  };

  let past = $state.raw(loadHistory());
  let asking = $state.raw<PastMatch | null>(null);
  let charting = $state.raw<PastMatch | null>(null);

  // A partida que acabou e ainda está na tela também conta.
  const current: PastMatch | null = match.over
    ? { savedAt: match.endedAt ?? new Date().toISOString(), config: match.config, rounds: match.rounds }
    : null;
  const all = $derived(current ? [...past, current] : past);
  let aliases = $state.raw(loadAliases());
  const ranks = $derived(ranking(all, aliases));

  /** Nomes marcados para juntar; null fora desse modo. */
  let picked = $state.raw<string[] | null>(null);
  let keep = $state('');
  const clash = $derived(picked && playedTogether(all, picked, aliases));
  const list = new Intl.ListFormat('pt-BR');
  function pick(name: string) {
    picked = picked!.includes(name) ? picked!.filter((n) => n !== name) : [...picked!, name];
    // Sugere o nome mais usado.
    const played = (n: string) => ranks.find((r) => r.name === n)?.played ?? 0;
    keep = picked.reduce((best, n) => (played(n) > played(best) ? n : best), picked[0] ?? '');
  }
  function change(next: Aliases) {
    aliases = next;
    storeAliases(next);
    picked = null;
  }
  const games = $derived(
    all
      .map((m) => {
        const { result, players } = play(m.config, m.rounds);
        const title = result.kind === 'won' ? `${result.winner.name} venceu` : result.kind === 'draw' ? 'Empate' : 'Não terminou';
        return { m, title, names: players.map((p) => p.name).join(', ') };
      })
      .reverse(),
  );
  const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function remove(target: PastMatch) {
    past = past.filter((m) => m !== target);
    storeHistory(past);
    asking = null;
  }
</script>

<dialog {@attach open} {onclose} aria-labelledby="history-title">
  <h2 id="history-title">Histórico</h2>

  {#if ranks.length}
    <table class={{ picking: picked }}>
      <thead>
        <tr>
          <th scope="col">Jogador</th>
          <th scope="col">Vitórias</th>
          <th scope="col">Jogos</th>
          <th scope="col">Estouros</th>
        </tr>
      </thead>
      <tbody>
        {#each ranks as r (r.name)}
          <tr>
            <th scope="row">
              {#if picked}
                <label>
                  <input type="checkbox" checked={picked.includes(r.name)} onchange={() => pick(r.name)} />
                  <b>{r.name}</b>
                </label>
              {:else}
                {r.name}
              {/if}
              {#if r.nicknames.length}<span>Também {list.format(r.nicknames)}</span>{/if}
              {#if r.streak > 1 && !picked}<span>{r.streak} vitórias seguidas</span>{/if}
              {#if picked && r.nicknames.length}
                <button class="split" onclick={() => change(splitName(aliases, r.name))}>Separar</button>
              {/if}
            </th>
            <td class="wins">{r.wins}</td>
            <td>{r.played}</td>
            <td>{r.bursts}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if picked}
      <div class="merge">
        {#if clash}
          <p role="alert">{clash[0]} e {clash[1]} já jogaram a mesma partida. Não podem ser a mesma pessoa.</p>
        {:else if picked.length > 1}
          <fieldset>
            <legend>Qual nome fica?</legend>
            {#each picked as name (name)}
              <label><input type="radio" name="keep" value={name} bind:group={keep} /> {name}</label>
            {/each}
          </fieldset>
        {:else}
          <p>Marque os nomes que são da mesma pessoa.</p>
        {/if}
        <div class="actions">
          <button class="btn btn-quiet" onclick={() => (picked = null)}>Cancelar</button>
          <button
            class="btn btn-main"
            disabled={picked.length < 2 || !!clash}
            onclick={() => change(mergeNames(aliases, picked!, keep))}>Juntar</button
          >
        </div>
      </div>
    {:else}
      <p class="note">O ranking junta as partidas pelo nome do jogador.</p>
      {#if ranks.length > 1 || ranks[0]?.nicknames.length}
        <button class="chart" onclick={() => (picked = [])}>Juntar apelidos</button>
      {/if}
    {/if}
  {/if}

  {#if games.length}
    <h3>Partidas</h3>
    <ul>
      {#each games as { m, title, names } (m)}
        <li>
          <div>
            <strong>{title}</strong>
            <span>{day.format(new Date(m.savedAt))}, {m.rounds.length} {m.rounds.length === 1 ? 'rodada' : 'rodadas'}</span>
            <span>{names}</span>
          </div>
          {#if asking !== m}<button class="chart" onclick={() => (charting = m)}>Gráfico</button>{/if}
          {#if m !== current}
            {#if asking === m}
              <button class="danger" onclick={() => remove(m)}>Apagar partida</button>
            {:else}
              <button class="square" aria-label="Apagar esta partida" onclick={() => (asking = m)}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" /></svg>
              </button>
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {:else}
    <p class="empty">Nenhuma partida ainda. Quando uma acabar, ela aparece aqui com o ranking da mesa.</p>
  {/if}

  <button class="btn btn-main" onclick={onclose}>Fechar</button>
</dialog>

{#if charting}
  <Chart config={charting.config} rounds={charting.rounds} when={new Date(charting.savedAt)} onclose={() => (charting = null)} />
{/if}

<style>
  table {
    width: 100%;
    margin-top: 16px;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  thead th {
    padding: 0 3px 6px;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-soft);
  }
  th:first-child {
    width: 99%;
    max-width: 0;
    padding-left: 0;
    overflow-wrap: anywhere;
    text-align: left;
  }
  tbody tr {
    border-top: 1px solid #d5e4e1;
  }
  tbody th,
  td {
    height: 42px;
    padding-block: 7px;
    font: 600 20px/1.2 var(--display);
  }
  th span {
    display: block;
    margin-top: 2px;
    font: 500 13px/1.3 var(--ui);
    color: var(--ink-soft);
  }
  td {
    text-align: center;
  }
  th label,
  .merge label {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
  }
  th b {
    font-weight: inherit;
  }
  input {
    flex: none;
    width: 22px;
    height: 22px;
    margin: 0 0 0 3px;
    accent-color: var(--table);
  }
  /* Celular estreito: durante a escolha, o espaço é dos nomes. */
  @media (max-width: 359px) {
    .picking :is(th, td):nth-child(4) {
      display: none;
    }
  }
  .split {
    min-height: 44px;
    font: 600 15px/1 var(--ui);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .merge {
    margin-top: 12px;
    padding: 14px 16px 16px;
    border-radius: 12px;
    font-size: 16px;
    line-height: 1.4;
    background: #eef5f4;
  }
  fieldset {
    min-width: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    font-weight: 650;
  }
  .merge label {
    overflow-wrap: anywhere;
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 12px;
  }
  .actions .btn {
    margin: 0;
  }
  .btn:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .note + .chart {
    margin-top: 10px;
  }
  .wins {
    font-size: 26px;
    font-weight: 750;
  }
  .note,
  .empty {
    margin: 10px 0 0;
    font-size: 14px;
    line-height: 1.45;
    color: var(--ink-soft);
  }
  .empty {
    font-size: 16px;
  }
  h3 {
    margin: 22px 0 4px;
    font: 650 22px/1 var(--display);
  }
  ul {
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 0;
  }
  li + li {
    border-top: 1px solid #d5e4e1;
  }
  li div {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
    font-size: 14px;
    overflow-wrap: anywhere;
    color: var(--ink-soft);
  }
  strong {
    font: 650 20px/1.1 var(--display);
    color: var(--ink);
  }
  .chart,
  .square,
  .danger {
    flex: none;
    min-width: 44px;
    min-height: 44px;
    border-radius: 10px;
  }
  .square {
    display: grid;
    place-items: center;
  }
  .square svg {
    width: 16px;
    fill: none;
    stroke: var(--ink-soft);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .chart {
    padding: 0 12px;
    font-size: 15px;
    font-weight: 600;
    background: #e3eeec;
  }
  .danger {
    padding: 0 12px;
    font-size: 15px;
    font-weight: 650;
    color: #fff;
    background: var(--card-back);
  }
  .btn {
    width: 100%;
    margin-top: 20px;
  }
</style>
