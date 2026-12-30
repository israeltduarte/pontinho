<script lang="ts">
  import { prefersReducedMotion, Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { escape, maxSafe, type Player } from '../lib/game';
  import { match } from '../lib/match.svelte';

  let { player }: { player: Player } = $props();

  let input: HTMLInputElement;

  const max = $derived(maxSafe(match.config));
  const bursting = $derived(match.reveal?.burst.includes(player.id) ?? false);
  const total = $derived(match.reveal?.rawTotals[player.id] ?? player.total);
  const typed = $derived(Number(match.draft[player.id] || 0));
  const next = $derived(total + typed);
  const active = $derived(match.activeId === player.id);
  const locked = $derived(player.out || match.over);
  const share = (points: number) => Math.min(points / max, 1);

  const counter = Tween.of(() => total, {
    duration: () => (prefersReducedMotion.current ? 0 : 650),
    easing: cubicOut,
  });

  const status = $derived.by(() => {
    if (bursting) return `Estourou com ${total}`;
    if (player.out) return 'Fora do jogo';
    if (typed && next > max) return `Vai estourar com ${next}`;
    if (typed) return `Vai para ${next}`;
    return `Escape ${escape(player, match.config)}`;
  });

  $effect(() => {
    if (!active) return;
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion.current ? 'auto' : 'smooth' });
  });
</script>

<li class={['lane', { last: player.lastLife, out: player.out && !bursting, bursting, active }]}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (atalho de toque; o campo ao lado é o controle) -->
  <div class="track" onclick={() => !locked && match.activate(player.id)}>
    <div class={['fill preview', { danger: next > max }]} style:transform="scaleX({share(next)})"></div>
    <div class="fill" style:transform="scaleX({player.out ? 1 : share(total)})"></div>

    <div class="who">
      <span class="name">{player.name}</span>
      <span class="meta">
        {#if !player.out}
          <span class="lives" role="img" aria-label="{player.lives + 1} de {match.config.bursts + 1} vidas">
            {#each { length: match.config.bursts + 1 } as _, i}
              <svg class={{ lost: i > player.lives }} viewBox="0 0 16 15" aria-hidden="true">
                <path d="M8 14.5C2.6 10.4.5 7.8.5 4.9A4 4 0 0 1 8 3a4 4 0 0 1 7.5 1.9c0 2.9-2.1 5.5-7.5 9.6z" />
              </svg>
            {/each}
          </span>
        {/if}
        <span class="status">{status}</span>
      </span>
    </div>
    <output class="total" aria-label="Total de {player.name}">{Math.round(counter.current)}</output>
  </div>

  <input
    bind:this={input}
    class="slot"
    type="text"
    inputmode="none"
    autocomplete="off"
    aria-label="Pontos de {player.name} nesta rodada"
    placeholder={match.isInferred(player.id) ? '0' : ''}
    disabled={locked}
    value={match.draft[player.id] ?? ''}
    onfocus={() => {
      match.activate(player.id);
      input.select();
    }}
    oninput={(e) => {
      match.type(player.id, e.currentTarget.value);
      e.currentTarget.value = match.draft[player.id] ?? '';
    }}
    onkeydown={(e) => {
      if (e.key !== 'Enter' || e.repeat) return;
      e.preventDefault();
      match.advance();
    }}
  />
</li>

<style>
  .lane {
    --tone: var(--calm);
    display: grid;
    grid-template-columns: 1fr 76px;
    gap: 6px;
    min-height: 72px;
    flex: 1 1 72px;
    max-height: 112px;
    transition: transform 500ms var(--glide);
  }
  .last {
    --tone: var(--last);
  }
  .out,
  .bursting {
    --tone: var(--bust);
  }
  .out {
    transform: rotate(-0.8deg) scale(0.985);
  }

  .track {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
    padding: 8px 14px;
    border-radius: 12px;
    background: var(--card);
    overflow: hidden;
  }
  .fill {
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--tone);
    transform-origin: left;
    transition:
      transform 700ms var(--glide),
      background-color 500ms;
  }
  .preview {
    background: color-mix(in srgb, var(--tone) 38%, white);
    transition-duration: 220ms;
  }
  .preview.danger {
    background: color-mix(in srgb, var(--bust) 45%, white);
  }

  .who {
    display: grid;
    gap: 4px;
    min-width: 0;
  }
  .name {
    font: 650 25px/1.05 var(--display);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    line-height: 1.2;
    font-weight: 550;
    font-variant-numeric: tabular-nums;
  }
  .lives {
    display: flex;
    flex: none;
    gap: 2px;
  }
  .lives svg {
    width: 14px;
    fill: #c81e33;
    stroke: #c81e33;
    transition:
      fill 300ms,
      stroke 300ms;
  }
  .lives .lost {
    fill: transparent;
    stroke: var(--ink-soft);
    animation: lose 700ms var(--glide);
  }
  .total {
    font: 750 48px/1 var(--display);
    font-variant-numeric: tabular-nums lining-nums;
    letter-spacing: -0.02em;
  }

  .slot {
    width: 100%;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 12px;
    text-align: center;
    font: 600 32px/1 var(--display);
    font-variant-numeric: tabular-nums lining-nums;
    color: var(--on-table);
    background: var(--table-deep);
    caret-color: var(--ink);
    transition: background-color 160ms;
  }
  .slot::placeholder {
    color: var(--on-table-soft);
    opacity: 1;
  }
  .active .slot,
  .slot:focus {
    color: var(--ink);
    background: var(--card);
    outline: 3px solid var(--last);
    outline-offset: -3px;
  }
  .active .slot::placeholder {
    color: var(--ink-soft);
  }
  .slot:disabled {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--table-line);
  }

  .bursting .track {
    animation: burst 520ms 260ms linear;
  }

  @keyframes burst {
    15% {
      transform: translateX(7px) rotate(0.6deg);
    }
    35% {
      transform: translateX(-6px) rotate(-0.5deg);
    }
    55% {
      transform: translateX(4px);
    }
    75% {
      transform: translateX(-2px);
    }
  }
  @keyframes lose {
    30% {
      transform: scale(1.9);
    }
  }

  @media (min-width: 900px) {
    .lane {
      grid-template-columns: 1fr 120px;
      gap: 10px;
      min-height: 76px;
      max-height: 128px;
    }
    .track {
      padding: 12px 24px;
      border-radius: 16px;
    }
    .slot {
      border-radius: 16px;
      font-size: 44px;
    }
    .name {
      font-size: 34px;
    }
    .meta {
      font-size: 16px;
    }
    .lives svg {
      width: 17px;
    }
    .total {
      font-size: 68px;
    }
  }
</style>
