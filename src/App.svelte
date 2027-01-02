<script lang="ts">
  import { onMount, type Component } from 'svelte';
  import ConfirmRestart from './components/ConfirmRestart.svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import CorrectRound from './components/CorrectRound.svelte';
  import DealerSeal from './components/DealerSeal.svelte';
  import Finish from './components/Finish.svelte';
  import History from './components/History.svelte';
  import Keypad from './components/Keypad.svelte';
  import Lane from './components/Lane.svelte';
  import ScoreSheet from './components/ScoreSheet.svelte';
  import Settings from './components/Settings.svelte';
  import { unlockAudio } from './lib/audio';
  import { keepAwake } from './lib/awake';
  import { publisher, viewer } from './lib/live.svelte';
  import { match } from './lib/match.svelte';
  import { IDLE, opensAlone } from './lib/trivia-draw';

  let dialog = $state<'settings' | 'restart' | 'history' | 'live' | 'trivia' | null>(null);
  let correcting = $state<number | null>(null);
  const close = () => (dialog = null);
  const started = $derived(match.rounds.length > 0);
  /** Aparelho novo: ainda não há jogadores. */
  const empty = $derived(!match.config.seats.length);

  const watching = !!viewer.id;
  /** Quem assiste não vê nada até a mesa chegar, para não confundir com o próprio placar. */
  const ready = $derived(!watching || match.watching);

  $effect(() => match.save());
  if (watching) onMount(() => viewer.watch());
  else {
    $effect(() => {
      if (publisher.room) publisher.publish(match.table());
    });
  }

  $effect(() => {
    if (!ready || match.finished || (!started && !watching)) return;
    // Cada ponto digitado ou rodada fechada renova o prazo.
    void JSON.stringify(match.draft);
    void match.rounds;
    return keepAwake();
  });

  // Carregadas só na hora de usar: a lista de curiosidades e o gerador de código QR.
  const trivia = () => import('./components/Trivia.svelte');
  const live = () => import('./components/Live.svelte');

  // Ninguém toca na tela há um tempo e não há pontos pela metade: uma curiosidade para passar o tempo.
  let touched = $state(0);
  /** A curiosidade abriu sozinha: qualquer movimento do cursor fecha. */
  let idle = $state(false);
  $effect(() => {
    void touched;
    void match.rounds;
    const typing = Object.values(match.draft).some(Boolean);
    if (!ready || !started || match.over || match.reveal || dialog || correcting !== null || typing) return;
    const timer = setTimeout(() => {
      if (!document.hidden && opensAlone() && !document.querySelector('dialog[open]')) {
        idle = true;
        dialog = 'trivia';
      }
    }, IDLE);
    return () => clearTimeout(timer);
  });

  const openTrivia = () => {
    idle = false;
    dialog = 'trivia';
  };

  const dealer = $derived(match.game.players.find((p) => p.id === match.dealerId));

  // Quando a carta de um eliminado bate, a mesa sente.
  let lanes = $state<HTMLUListElement>();
  $effect(() => {
    if (!match.fallen.length || prefersReducedMotion.current) return;
    const timer = setTimeout(() => {
      navigator.vibrate?.(70);
      lanes?.animate(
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

<!-- Quem assiste não fecha rodadas; o primeiro toque libera o som. -->
<svelte:window
  onpointerdown={() => {
    touched += 1;
    if (watching) unlockAudio();
  }}
  onpointermove={() => (touched += 1)}
  onwheel={() => (touched += 1)}
  onkeydown={() => (touched += 1)}
/>

{#if !ready}
  <div class="notice" role="status">
    {#if viewer.status === 'ended'}
      <h1>Esta mesa não está mais ao vivo</h1>
      <a href="/">Abrir meu placar</a>
    {:else if viewer.status === 'offline'}
      <h1>Sem conexão</h1>
      <p>Tentando de novo…</p>
    {:else}
      <h1>Buscando a mesa…</h1>
    {/if}
  </div>
{:else}
<div class="app">
  <header>
    <h1>{empty ? 'Pontinho' : match.finished ? 'Fim de jogo' : `Rodada ${match.rounds.length + (match.over ? 0 : 1)}`}</h1>
    {#if watching}
      <a href="/">Meu placar</a>
    {:else}
      <!-- No fim da partida, o painel do vencedor traz essas duas ações. -->
      {#if !match.finished}
        <button disabled={!started} onclick={() => match.undo()}>Desfazer</button>
        <button disabled={!started} onclick={() => (dialog = 'restart')}>Novo jogo</button>
      {/if}
      <button onclick={() => (dialog = 'settings')}>Ajustes</button>
    {/if}
    <div class={['second', { inline: match.finished }]}>
      <p class="dealer">
        {#if dealer && !match.over}<b><DealerSeal /></b><span>{dealer.name}</span> <i>dá as cartas</i>{/if}
      </p>
      <button class="bulb" aria-label="Curiosidades" title="Curiosidades" onclick={openTrivia}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 18h6M10 21h4M8.5 15c0-2-2.5-3-2.5-6.2a6 6 0 0 1 12 0c0 3.2-2.5 4.2-2.5 6.2z" />
        </svg>
      </button>
      {#if watching}
        <span class={['live on', viewer.status]} role="status">
          {viewer.status === 'live' ? 'Ao vivo' : viewer.status === 'ended' ? 'Encerrado' : 'Sem conexão'}
        </span>
      {:else}
        <button onclick={() => (dialog = 'history')}>Histórico</button>
        <button class={['live', publisher.status, { on: publisher.room }]} onclick={() => (dialog = 'live')}>Ao vivo</button>
      {/if}
    </div>
  </header>

  {#if empty}
    <div class="empty">
      <h2>Quem vai jogar?</h2>
      {#if !watching}<button class="btn btn-main" onclick={() => (dialog = 'settings')}>Adicionar jogadores</button>{/if}
    </div>
  {:else}
  <main>
    <ul class="lanes" bind:this={lanes} aria-label="Jogadores">
      {#each match.game.players as player (player.id)}
        <Lane {player} />
      {/each}
    </ul>
    <div class="history"><ScoreSheet oncorrect={watching ? undefined : (index) => (correcting = index)} /></div>
  </main>

  {#if match.finished || !watching}
    <div class="dock">
      {#if match.finished}<Finish />{:else}<Keypad />{/if}
    </div>
  {/if}
  {/if}
</div>
{/if}

{#if match.celebrating && !match.reveal && Finale}<Finale ondone={() => (match.celebrating = false)} />{/if}
{#if dialog === 'settings'}<Settings onclose={close} />{/if}
{#if correcting !== null}<CorrectRound index={correcting} onclose={() => (correcting = null)} />{/if}
{#if dialog === 'restart'}<ConfirmRestart onclose={close} />{/if}
{#if dialog === 'history'}<History onclose={close} />{/if}
{#if dialog === 'trivia'}{#await trivia() then { default: Trivia }}<Trivia {idle} onclose={close} />{/await}{/if}
{#if dialog === 'live'}{#await live() then { default: Live }}<Live onclose={close} />{/await}{/if}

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
    order: -2;
    font: 700 26px/1 var(--display);
    font-variant-numeric: lining-nums;
    white-space: nowrap;
  }
  .second {
    display: flex;
    flex-basis: 100%;
    align-items: center;
    gap: 2px;
    min-width: 0;
  }
  .inline {
    flex-basis: auto;
    order: -1;
  }
  .inline .dealer {
    display: none;
  }
  .live {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  span.live {
    padding-right: 8px;
    font-size: 15px;
    font-weight: 600;
  }
  .on::before {
    content: '';
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--calm);
  }
  .on.offline::before,
  .on.ended::before {
    background: var(--last);
  }
  .notice {
    display: grid;
    place-content: center;
    gap: 14px;
    height: 100dvh;
    padding: 24px;
    text-align: center;
    color: var(--on-table);
  }
  .empty {
    display: grid;
    grid-row: 2 / -1;
    grid-column: 1 / -1;
    place-content: center;
    gap: 18px;
    padding: 24px;
    text-align: center;
    color: var(--on-table);
  }
  .empty h2 {
    font: 700 32px/1.1 var(--display);
  }
  .empty .btn {
    color: var(--table-deep);
    background: var(--card);
    padding-inline: 28px;
  }
  .notice h1 {
    white-space: normal;
  }
  header a {
    align-content: center;
    min-height: 44px;
    padding: 0 8px;
    font-size: 15px;
    font-weight: 600;
  }
  a {
    color: inherit;
  }
  .dealer {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 8px;
    min-width: 0;
    font-size: 16px;
    font-weight: 600;
  }
  .dealer i {
    flex: none;
    margin-left: -3px;
    font-style: normal;
  }
  .dealer b {
    flex: none;
    font-size: 28px;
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
  .bulb svg {
    display: block;
    width: 24px;
    margin: 0 auto;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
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

  .second button {
    padding: 0 5px;
  }
  .second .bulb {
    flex: none;
    width: 34px;
  }
  /* No fim, o celular precisa da linha para os outros botões. */
  @media (max-width: 899px) {
    .inline .bulb {
      display: none;
    }
  }

  @media (max-width: 359px) {
    /* O nome inteiro vale mais: o selo já diz o resto. */
    .dealer i {
      display: none;
    }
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
      gap: 0 4px;
      /* O texto do último botão termina na mesma linha do painel abaixo. */
      margin-right: -14px;
      padding: 0 0 16px;
    }
    h1 {
      font-size: 40px;
    }
    /* Cabe tudo em uma linha: sobra altura para as cartas. */
    h1 {
      flex: none;
    }
    .second {
      flex: 1;
      order: -1;
      justify-content: flex-end;
      gap: 4px;
    }
    .dealer {
      margin-left: 24px;
    }
    span.live {
      padding-right: 14px;
    }
    header button,
    .second button {
      padding: 0 14px;
      font-size: 16px;
    }
    .second .bulb {
      width: 52px;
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
      padding: 28px 0;
      overflow: auto;
      /* Mostra que há mais rodadas abaixo, em vez de cortar uma linha ao meio. */
      mask-image: linear-gradient(#000 calc(100% - 44px), transparent);
    }
    .dock {
      grid-column: 2;
      grid-row: 2;
      padding: 0;
      background: none;
    }
  }
</style>
