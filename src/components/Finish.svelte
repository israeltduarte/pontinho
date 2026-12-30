<script lang="ts">
  import { match } from '../lib/match.svelte';

  const result = $derived(match.game.result);
</script>

<section class="finish" role="status">
  {#if result.kind === 'won'}
    <h2>{result.winner.name} venceu!</h2>
    <p>{match.rounds.length === 1 ? 'Em uma rodada só' : `Em ${match.rounds.length} rodadas`}, com {result.winner.total} pontos.</p>
  {:else}
    <h2>Empate</h2>
    <p>Todo mundo estourou na mesma rodada.</p>
  {/if}
  <div class="actions">
    <button class="btn btn-main" onclick={() => match.restart()}>Novo jogo</button>
    <button class="btn btn-quiet" onclick={() => match.undo()}>Corrigir última rodada</button>
  </div>
</section>

<style>
  .finish {
    position: relative;
    display: grid;
    gap: 8px;
    padding: 26px 20px 20px;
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
  .actions {
    display: grid;
    gap: 8px;
    margin-top: 12px;
  }
</style>
