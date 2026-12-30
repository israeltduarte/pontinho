<script lang="ts">
  import { match } from '../lib/match.svelte';

  const result = $derived(match.game.result);
  const SUITS = ['♠', '♥', '♣', '♦'];
  const pips = Array.from({ length: 28 }, (_, i) => ({
    suit: SUITS[i % 4],
    red: i % 2 === 1,
    x: (Math.random() - 0.5) * 110,
    lift: 25 + Math.random() * 45,
    spin: (Math.random() - 0.5) * 720,
    delay: Math.random() * 260,
  }));
</script>

<section class="finish" role="status">
  {#if result.kind === 'won'}
    <div class="pips" aria-hidden="true">
      {#each pips as p}
        <span
          class={{ red: p.red }}
          style:--x="{p.x}vmin"
          style:--lift="{-p.lift}dvh"
          style:--spin="{p.spin}deg"
          style:animation-delay="{p.delay}ms">{p.suit}&#xFE0E;</span
        >
      {/each}
    </div>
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
  .pips {
    position: absolute;
    inset: 20% 50% auto;
    z-index: 1;
    pointer-events: none;
  }
  .pips span {
    position: absolute;
    font-size: 30px;
    color: var(--ink);
    opacity: 0;
    animation: toss 1900ms cubic-bezier(0.2, 0.7, 0.4, 1) both;
  }
  .pips .red {
    color: #e0263d;
  }
  @keyframes toss {
    0% {
      opacity: 1;
      transform: none;
    }
    55% {
      opacity: 1;
      transform: translate(calc(var(--x) * 0.8), var(--lift)) rotate(calc(var(--spin) * 0.6));
    }
    100% {
      opacity: 0;
      transform: translate(var(--x), calc(var(--lift) * 0.35)) rotate(var(--spin));
    }
  }
</style>
