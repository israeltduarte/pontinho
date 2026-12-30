<script lang="ts">
  import { slide } from 'svelte/transition';
  import { match } from '../lib/match.svelte';

  // Mais recente primeiro: é a que se confere na mesa.
  const rows = $derived(
    match.rounds.map((round, i) => ({ n: i + 1, round, burst: match.game.outcomes[i]?.burst ?? [] })).reverse(),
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
            <tr>
              <th scope="row">{n}</th>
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
  .col {
    display: block;
    max-width: 76px;
    margin: 0 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  td {
    min-width: 48px;
    padding: 5px 4px;
    font: 600 21px/1.2 var(--display);
  }
  tbody tr {
    border-top: 1px solid var(--table-line);
    animation: new-row 600ms var(--glide);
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
