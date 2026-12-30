<script lang="ts">
  import ConfirmRestart from './components/ConfirmRestart.svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import type { Component } from 'svelte';
  import CorrectRound from './components/CorrectRound.svelte';
  import DealerIcon from './components/DealerIcon.svelte';
  import Finish from './components/Finish.svelte';
  import Keypad from './components/Keypad.svelte';
  import Lane from './components/Lane.svelte';
  import ScoreSheet from './components/ScoreSheet.svelte';
  import Settings from './components/Settings.svelte';
  import { match } from './lib/match.svelte';

  let dialog = $state<'settings' | 'restart' | null>(null);
  let correcting = $state<number | null>(null);
  const close = () => (dialog = null);
  const started = $derived(match.rounds.length > 0);

  $effect(() => match.save());

  const dealer = $derived(match.game.players.find((p) => p.id === match.dealerId));

  // Quando a carta de um eliminado bate, a mesa sente.
  let lanes: HTMLUListElement;
  $effect(() => {
    if (!match.fallen.length || prefersReducedMotion.current) return;
    const timer = setTimeout(() => {
      navigator.vibrate?.(70);
      lanes.animate(
        [0, 7, -4, 2, 0].map((y) => ({ transform: `translateY(${y}px)` })),
        { duration: 380, easing: 'ease-out' },
      );
    }, 740);
    return () => clearTimeout(timer);
  });

  // Carregada à parte, durante a partida, para não pesar na abertura do app.
  let Finale = $state.raw<Component<{ ondone: () => void }> | null>(null);
  $effect(() => {
    if (!started || Finale) return;
    import('./components/Finale.svelte').then(
      (m) => (Finale = m.default),
      () => {},
    );
  });
  $effect(() => {
    if (match.celebrating && !match.reveal && !Finale) match.celebrating = false;
  });
</script>

<div class="app">
  <header>
    <h1>{match.finished ? 'Fim de jogo' : `Rodada ${match.rounds.length + (match.over ? 0 : 1)}`}</h1>
    <!-- No fim da partida, o painel do vencedor traz essas duas ações. -->
    {#if !match.finished}
      <button disabled={!started} onclick={() => match.undo()}>Desfazer</button>
      <button disabled={!started} onclick={() => (dialog = 'restart')}>Novo jogo</button>
    {/if}
    <button onclick={() => (dialog = 'settings')}>Ajustes</button>
    {#if dealer && !match.over}
      <p class="dealer"><DealerIcon /><span>{dealer.name} dá as cartas</span></p>
    {/if}
  </header>

  <main>
    <ul class="lanes" bind:this={lanes} aria-label="Jogadores">
      {#each match.game.players as player (player.id)}
        <Lane {player} />
      {/each}
    </ul>
    <div class="history"><ScoreSheet oncorrect={(index) => (correcting = index)} /></div>
  </main>

  <div class="dock">
    {#if match.finished}<Finish />{:else}<Keypad />{/if}
  </div>
</div>

{#if match.celebrating && !match.reveal && Finale}<Finale ondone={() => (match.celebrating = false)} />{/if}
{#if dialog === 'settings'}<Settings onclose={close} />{/if}
{#if correcting !== null}<CorrectRound index={correcting} onclose={() => (correcting = null)} />{/if}
{#if dialog === 'restart'}<ConfirmRestart onclose={close} />{/if}

<style>
  .app {
    display: grid;
    grid-template: auto 1fr auto / minmax(0, 1fr);
    height: 100dvh;
    padding-top: env(safe-area-inset-top);
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 2px;
    padding: 6px 6px 6px 14px;
    color: var(--on-table);
  }
  h1 {
    flex: 1;
    font: 700 26px/1 var(--display);
    font-variant-numeric: lining-nums;
    white-space: nowrap;
  }
  .dealer {
    display: flex;
    flex-basis: 100%;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding-bottom: 4px;
    font-size: 16px;
    font-weight: 600;
  }
  .dealer span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  header button {
    min-height: 44px;
    padding: 0 8px;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
  }
  header button:disabled {
    color: var(--on-table-soft);
    opacity: 0.55;
    cursor: default;
  }
  main {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-height: 0;
    padding: 2px 12px 16px;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .lanes {
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
    gap: 6px;
    list-style: none;
  }
  .dock {
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
    background: var(--table-deep);
  }

  @media (max-width: 359px) {
    header {
      padding-left: 12px;
    }
    h1 {
      font-size: 22px;
    }
    header button {
      padding: 0 5px;
      font-size: 14px;
    }
  }

  @media (min-width: 900px) {
    .app {
      grid-template: auto auto 1fr / minmax(0, 1fr) 360px;
      column-gap: 40px;
      max-width: 1240px;
      margin: 0 auto;
      padding: 20px 32px 32px;
    }
    header {
      grid-column: 1 / -1;
      gap: 10px;
      padding: 0 0 16px;
    }
    h1 {
      font-size: 40px;
    }
    header button {
      padding: 0 14px;
      font-size: 16px;
    }
    main {
      display: contents;
    }
    .lanes {
      grid-column: 1;
      grid-row: 2 / 4;
      gap: 10px;
      min-height: 0;
      padding: 4px;
      margin: -4px;
      overflow: hidden auto;
    }
    .history {
      grid-column: 2;
      grid-row: 3;
      min-height: 0;
      padding-top: 28px;
      overflow: auto;
    }
    .dock {
      grid-column: 2;
      grid-row: 2;
      padding: 0;
      background: none;
    }
  }
</style>
