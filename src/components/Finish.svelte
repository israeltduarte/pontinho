<script lang="ts">
  import Chart from './Chart.svelte';
  import { match } from '../lib/match.svelte';
  import { resultImage, shareImage } from '../lib/result-image';
  import { titles } from '../lib/titles';

  const result = $derived(match.game.result);
  const awards = $derived(titles(match.config, match.rounds, match.game));

  let charting = $state(false);

  // A imagem fica pronta antes do toque: alguns navegadores só compartilham na mesma hora.
  let image = $state.raw<File | null>(null);
  $effect(() => {
    let current = true;
    const when = match.endedAt ? new Date(match.endedAt) : new Date();
    image = null;
    resultImage(match.game, awards, when).then(
      (file) => current && (image = file),
      () => {},
    );
    return () => (current = false);
  });
</script>

<section class="finish" role="status">
  {#if result.kind === 'won'}
    <h2>{result.winner.name} venceu!</h2>
    <p>{match.rounds.length === 1 ? 'Em uma rodada só' : `Em ${match.rounds.length} rodadas`}, com {result.winner.total} pontos.</p>
  {:else}
    <h2>Empate</h2>
    <p>Todo mundo estourou na mesma rodada.</p>
  {/if}

  {#if awards.length}
    <ul>
      {#each awards.slice(0, 3) as { id, name, title, detail } (id)}
        <li><strong>{title}: {name}</strong><span>{detail}</span></li>
      {/each}
    </ul>
  {/if}

  <div class="actions">
    {#if !match.watching}
      <button class="btn btn-main wide" onclick={() => match.restart()}>Novo jogo</button>
    {/if}
    <button class="btn btn-quiet" onclick={() => (charting = true)}>Gráfico</button>
    <button class="btn btn-quiet" disabled={!image} aria-label="Enviar resultado" onclick={() => image && shareImage(image)}>Enviar</button>
    {#if !match.watching}
      <button class="btn btn-quiet" aria-label="Corrigir rodada" onclick={() => match.undo()}>Corrigir</button>
    {/if}
  </div>
</section>

{#if charting}
  <Chart
    config={match.config}
    rounds={match.rounds}
    when={match.endedAt ? new Date(match.endedAt) : new Date()}
    onclose={() => (charting = false)}
  />
{/if}

<style>
  .finish {
    position: relative;
    display: grid;
    gap: 6px;
    max-height: 62dvh;
    padding: 20px 16px 16px;
    overflow: hidden auto;
    border-radius: 16px;
    text-align: center;
    background: var(--card);
    animation: deal 520ms var(--glide);
  }
  h2 {
    font: 750 clamp(34px, 10vw, 46px)/1 var(--display);
    overflow-wrap: anywhere;
  }
  p {
    color: var(--ink-soft);
  }
  ul {
    display: grid;
    gap: 8px;
    margin-top: 8px;
    list-style: none;
  }
  li {
    display: grid;
    gap: 1px;
    font-size: 15px;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  strong {
    font: 700 20px/1.1 var(--display);
  }
  li span {
    color: var(--ink-soft);
  }
  .actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(88px, 1fr));
    gap: 8px;
    margin-top: 12px;
  }
  .actions .btn {
    padding: 0 8px;
  }
  .wide {
    grid-column: 1 / -1;
  }
</style>
