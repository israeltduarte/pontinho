<script lang="ts">
  import { slide } from 'svelte/transition';
  import { match } from '../lib/match.svelte';

  let { oncorrect }: { oncorrect?: (index: number) => void } = $props();

  /** Na rodada em animação, só marca os estouros que já apareceram. */
  const burstsAt = (i: number) => {
    const all = match.game.outcomes[i]?.burst ?? [];
    return i === match.rounds.length - 1 ? all.filter((id) => !match.waiting(id)) : all;
  };

  // Mais recente primeiro: é a que se confere na mesa.
  const rows = $derived(
    match.rounds.map((round, i) => ({ n: i + 1, round, burst: burstsAt(i) })).reverse(),
  );
</script>

{#if rows.length}
  <section class="sheet" transition:slide={{ duration: 250 }} aria-labelledby="sheet-title">
    <h2 id="sheet-title">Rodadas</h2>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th scope="col"><span class="sr-only">Rodada</span></th>
            {#each match.game.players as p (p.id)}
              <th scope="col"><span class="col">{p.name}</span></th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as { n, round, burst } (n)}
            <!-- A linha toda responde ao toque; o botão atende teclado e leitor de tela. -->
            <tr class={{ editable: oncorrect }} onclick={() => oncorrect?.(n - 1)}>
              <th scope="row">
                {#if oncorrect}
                  <button aria-label="Corrigir rodada {n}">
                    {n}
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2.5 13.5.7-3 7.3-7.3 2.3 2.3-7.3 7.3z" /></svg>
                  </button>
                {:else}
                  {n}
                {/if}
              </th>
              {#each match.game.players as p (p.id)}
                <td>
                  {#if burst.includes(p.id)}
                    <span class="burst" title="Estourou">{round[p.id]}<span class="sr-only"> (estourou)</span></span>
                  {:else}
                    {round[p.id] ?? '–'}
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
{/if}

<style>
  .sheet {
    color: var(--on-table);
  }
  h2 {
    margin-bottom: 6px;
    font: 650 22px/1 var(--display);
  }
  .scroll {
    /* Prende os textos só para leitor de tela, que são absolutos. */
    position: relative;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  th {
    padding: 6px 4px;
    font-size: 14px;
    font-weight: 500;
    color: var(--on-table-soft);
  }
  thead th {
    vertical-align: bottom;
  }
  .col {
    display: -webkit-box;
    max-width: 84px;
    margin: 0 auto;
    overflow: hidden;
    overflow-wrap: break-word;
    line-height: 1.15;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  td {
    min-width: 48px;
    height: 42px;
    padding: 0 4px;
    font: 600 21px/1.2 var(--display);
  }
  .editable {
    cursor: pointer;
  }
  tbody tr {
    border-top: 1px solid var(--table-line);
    animation: new-row 600ms var(--glide);
  }
  th button {
    display: flex;
    align-items: center;
    gap: 5px;
    min-height: 42px;
    padding: 0 6px;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;
  }
  th svg {
    width: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.4;
    stroke-linejoin: round;
  }
  .editable:active {
    background: var(--table-line);
  }
  .burst {
    display: inline-block;
    min-width: 34px;
    padding: 1px 6px;
    border-radius: 6px;
    color: var(--ink);
    background: var(--bust);
  }
  @keyframes new-row {
    from {
      background: var(--table-line);
      opacity: 0;
    }
  }
</style>
