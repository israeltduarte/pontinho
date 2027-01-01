<script lang="ts">
  import Chart from './Chart.svelte';
  import { play } from '../lib/game';
  import { loadHistory, ranking, storeHistory, type PastMatch } from '../lib/history';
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
  const ranks = $derived(ranking(all));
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
    <table>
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
            <th scope="row">{r.name}{#if r.streak > 1}<span>{r.streak} vitórias seguidas</span>{/if}</th>
            <td class="wins">{r.wins}</td>
            <td>{r.played}</td>
            <td>{r.bursts}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p class="note">O ranking junta as partidas pelo nome do jogador.</p>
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
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  tbody tr {
    border-top: 1px solid #d5e4e1;
  }
  tbody th,
  td {
    height: 42px;
    font: 600 20px/1.2 var(--display);
  }
  th span {
    display: block;
    overflow: hidden;
    font: 500 13px/1.2 var(--ui);
    text-overflow: ellipsis;
    color: var(--ink-soft);
  }
  td {
    text-align: center;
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
