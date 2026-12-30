<script lang="ts">
  import { match } from '../lib/match.svelte';

  // Mantém o foco no campo do jogador enquanto se toca no teclado.
  const keepFocus = (e: Event) => e.preventDefault();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="pad" onpointerdown={keepFocus} onmousedown={keepFocus}>
  {#each '1234567890' as digit}
    <button class={['key', { zero: digit === '0' }]} onclick={() => match.press(digit)}>{digit}</button>
  {/each}
  <button class="key erase" aria-label="Apagar" onclick={() => match.erase()}>
    <svg viewBox="0 0 28 20" aria-hidden="true"><path d="M9 1h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9l-8-9zM13 6l8 8m0-8-8 8" /></svg>
  </button>
  <button class={['key go', { ready: match.pending }]} onclick={() => match.advance()}>
    {match.pending ? 'Fechar rodada' : 'Próximo'}
  </button>
</div>

<style>
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 1fr) 1.25fr;
    grid-auto-rows: clamp(44px, 6.6dvh, 58px);
    gap: 6px;
  }
  .key {
    border-radius: 10px;
    font: 600 27px/1 var(--display);
    color: var(--on-table);
    background: var(--table);
    transition:
      background-color 200ms,
      transform 120ms var(--glide);
  }
  .key:active {
    background: var(--table-line);
    transform: scale(0.95);
    transition-duration: 0ms;
  }
  .zero {
    grid-column: 1 / 4;
    grid-row: 4;
  }
  .erase {
    grid-column: 4;
    grid-row: 1;
  }
  .erase svg {
    width: 28px;
    vertical-align: middle;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .go {
    grid-column: 4;
    grid-row: 2 / 5;
    padding: 0 8px;
    font: 650 18px/1.2 var(--ui);
    background: var(--table-line);
  }
  .go.ready {
    color: var(--ink);
    background: var(--card);
  }

  /* Com mouse e teclado físico, só o botão principal faz falta. */
  @media (min-width: 900px) and (pointer: fine) {
    .pad {
      display: block;
    }
    .key:not(.go) {
      display: none;
    }
    .go {
      width: 100%;
      min-height: 64px;
      font-size: 20px;
    }
  }
</style>
