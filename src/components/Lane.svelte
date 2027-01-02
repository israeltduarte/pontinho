<script module lang="ts">
  import { cubicInOut } from 'svelte/easing';
  import { crossfade } from 'svelte/transition';

  // O selo viaja da carta de um jogador para a do próximo.
  const [send, receive] = crossfade({
    duration: () => (prefersReducedMotion.current ? 0 : 700),
    easing: cubicInOut,
  });

  /** Jogador embaixo do selo que está sendo arrastado. */
  let target = $state<string | null>(null);

  /** Carta sendo levada para outra cadeira. A ordem só muda ao soltar; até lá, tudo é deslocamento visual. */
  let sort = $state<{ id: string; from: number; to: number; y: number; dy: number; pitch: number; settling: boolean } | null>(null);
  const SETTLE = 220;
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { prefersReducedMotion, Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { escape, maxSafe, type Player } from '../lib/game';
  import { match } from '../lib/match.svelte';
  import DealerSeal from './DealerSeal.svelte';

  let { player: current }: { player: Player } = $props();

  let input: HTMLInputElement;

  const max = $derived(maxSafe(match.config));
  const waiting = $derived(match.waiting(current.id));
  const player = $derived(waiting?.player ?? current);
  const bursting = $derived(match.isBursting(player.id));
  const out = $derived(player.out && !bursting);
  const result = $derived(match.game.result);
  const winner = $derived(match.finished && result.kind === 'won' && result.winner.id === player.id);
  const total = $derived(waiting ? player.total : (match.reveal?.rawTotals[player.id] ?? player.total));
  const typed = $derived(waiting?.points ?? Number(match.draft[player.id] || 0));
  const next = $derived(total + typed);
  const active = $derived(match.activeId === player.id);
  const dealing = $derived(!match.over && !match.reveal && match.dealerId === player.id);
  const slam = $derived(match.fallen.includes(player.id));
  const locked = $derived(current.out || match.over || match.watching);
  /** Força do tremor: quase nada em 100, bem forte a partir de 150. */
  const force = $derived(Math.min(0.3 + ((total - max) / max) * 2.2, 1.6));
  const share = (points: number) => Math.min(points / max, 1);

  /** Arraste do selo. Ao soltar em outro jogador, a viagem até o lugar certo começa de onde o dedo está. */
  let drag = $state<{ x: number; y: number; dx: number; dy: number; held: boolean } | null>(null);
  let dragged = false;
  function grab(e: PointerEvent) {
    if (match.watching || e.button) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragged = false;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, held: true };
  }
  function move(e: PointerEvent) {
    if (!drag?.held) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    if (Math.hypot(drag.dx, drag.dy) > 6) dragged = true;
    if (!dragged) return;
    // Vale a linha na altura do dedo, mesmo no vão entre duas ou um pouco para fora.
    const far = (el: HTMLElement) => {
      const box = el.getBoundingClientRect();
      return Math.max(box.top - e.clientY, e.clientY - box.bottom, 0);
    };
    const lanes = [...lane.parentElement!.querySelectorAll<HTMLElement>('.lane')];
    const nearest = lanes.sort((a, b) => far(a) - far(b))[0]!;
    const id = nearest.dataset.id!;
    target = far(nearest) < 24 && match.alive.some((p) => p.id === id) ? id : null;
  }
  function drop() {
    if (!drag?.held) return;
    const to = target;
    target = null;
    drag.held = false;
    if (to && to !== player.id) return match.deal(to);
    drag.dx = drag.dy = 0;
  }
  function cancel() {
    target = null;
    drag = null;
  }

  /** Com o mouse, a carta inteira arrasta; com o dedo, só a alça, para a lista continuar rolando. */
  const movable = $derived(!match.over && !match.watching && !match.reveal);
  let lane: HTMLLIElement;
  let sorted = false;
  let start: number | null = null;
  function lift(e: PointerEvent) {
    sorted = false;
    const handle = (e.target as Element).closest('.grip');
    if (!movable || sort || e.button || (e.pointerType !== 'mouse' && !handle)) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start = e.clientY;
  }
  function carry(e: PointerEvent) {
    if (start === null) return;
    const dy = e.clientY - start;
    if (!sort) {
      if (Math.abs(dy) < 6) return;
      const from = match.config.seats.findIndex((s) => s.id === player.id);
      const near = (lane.nextElementSibling ?? lane.previousElementSibling) as HTMLElement;
      sorted = true;
      sort = { id: player.id, from, to: from, y: start, dy, pitch: Math.abs(near.offsetTop - lane.offsetTop), settling: false };
    }
    const last = match.config.seats.length - 1;
    sort.dy = Math.max(-sort.from * sort.pitch, Math.min((last - sort.from) * sort.pitch, dy));
    sort.to = sort.from + Math.round(sort.dy / sort.pitch);
  }
  function settle(keep: boolean) {
    start = null;
    if (!sort || sort.settling) return;
    if (!keep) sort.to = sort.from;
    sort.dy = (sort.to - sort.from) * sort.pitch;
    sort.settling = true;
    setTimeout(async () => {
      const { id, to } = sort!;
      const focused = document.activeElement as HTMLElement | null;
      sort = null;
      match.move(id, to);
      // Trocar a linha de lugar na página tira o foco do campo.
      await tick();
      if (focused !== document.activeElement) focused?.focus({ preventScroll: true });
    }, prefersReducedMotion.current ? 0 : SETTLE);
  }
  const lifted = $derived(sort?.id === player.id);
  const shift = $derived.by(() => {
    if (!sort) return null;
    if (lifted) return sort.dy;
    const i = match.config.seats.findIndex((s) => s.id === player.id);
    if (i > sort.from && i <= sort.to) return -sort.pitch;
    if (i < sort.from && i >= sort.to) return sort.pitch;
    return 0;
  });

  const counter = Tween.of(() => total, {
    duration: () => (prefersReducedMotion.current ? 0 : 650),
    easing: cubicOut,
  });

  const status = $derived.by(() => {
    if (bursting) return `Estourou com ${total}`;
    if (winner) return 'Venceu a partida';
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

<li
  bind:this={lane}
  style:translate={shift === null ? null : `0 ${shift}px`}
  class={['lane', { lifted, sliding: sort && (!lifted || sort.settling), movable, last: player.lastLife, out, bursting, active, winner, slam, done: match.finished, aimed: target === player.id && !dealing }]}
  data-id={player.id}
  style:--force={bursting ? force : null}
>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (atalho de toque; o campo ao lado é o controle) -->
  <div
    class="track"
    onclick={() => !sorted && !locked && match.activate(player.id)}
    onmousedown={(e) => e.preventDefault()}
    onpointerdown={lift}
    onpointermove={carry}
    onpointerup={() => settle(true)}
    onpointercancel={() => settle(false)}
  >
    {#if movable}
      <span class="grip" title="Arraste para mudar a ordem">
        <svg viewBox="0 0 8 20" aria-hidden="true"><path d="M1.5 3h0M6.5 3h0M1.5 10h0M6.5 10h0M1.5 17h0M6.5 17h0" /></svg>
      </span>
    {/if}
    <div class={['fill preview', { danger: next > max }]} style:transform="scaleX({share(next)})"></div>
    <div class="fill" style:transform="scaleX({winner ? 1 : share(total)})"></div>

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
  {#if dealing}
    <!-- Fora da ordem do Tab para não atrapalhar quem digita; pelo teclado, a vez muda em Ajustes. -->
    <button
      type="button"
      tabindex="-1"
      class={['seal', { held: drag?.held }]}
      disabled={match.watching}
      title={match.watching ? 'Dá as cartas' : 'Dá as cartas. Arraste para passar a vez.'}
      aria-label="{player.name} dá as cartas. Arraste para passar a vez."
      style:translate={drag ? `${drag.dx}px ${drag.dy}px` : null}
      in:receive={{ key: 'seal' }}
      out:send={{ key: 'seal' }}
      onintrostart={() => (drag = null)}
      onoutroend={() => (drag = null)}
      onpointerdown={grab}
      onpointermove={move}
      onpointerup={drop}
      onpointercancel={cancel}
      onmousedown={(e) => e.preventDefault()}
      onclick={() => !dragged && !locked && match.activate(player.id)}
    >
      <DealerSeal stamp />
    </button>
  {/if}
</li>

<style>
  .lane {
    --tone: var(--calm);
    position: relative;
    display: grid;
    grid-template-columns: 1fr 76px;
    gap: 6px;
    min-height: 72px;
    flex: 1 1 72px;
    max-height: 112px;
  }
  .sliding {
    transition: translate 220ms var(--glide);
  }
  .lifted {
    z-index: 3;
  }
  .lifted .track {
    box-shadow: 0 10px 24px rgb(3 32 29 / 0.5);
  }
  .movable .track {
    padding-left: 24px;
    user-select: none;
    -webkit-user-select: none;
  }
  .grip {
    position: absolute;
    inset: 0 auto 0 0;
    display: grid;
    align-items: center;
    width: 40px;
    padding-left: 9px;
    cursor: grab;
    touch-action: none;
    -webkit-touch-callout: none;
  }
  .lifted .grip {
    cursor: grabbing;
  }
  .grip svg {
    width: 8px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
    opacity: 0.45;
  }
  .last {
    --tone: var(--last);
  }
  .bursting {
    --tone: var(--bust);
  }
  .winner {
    flex: 1.6 1 104px;
    max-height: 150px;
  }
  .winner .name {
    font-size: 34px;
  }
  .winner .total {
    font-size: 64px;
  }
  /* Quem saiu não marca pontos; no fim, ninguém marca, e a carta ocupa a linha toda. */
  .out .slot {
    visibility: hidden;
  }
  .done .slot {
    display: none;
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
  /* Quem saiu vira a carta de costas: vermelho liso com a borda branca do baralho. */
  .out .track {
    box-shadow: inset 0 0 0 3px var(--card);
    color: var(--card);
    background: var(--card-back);
  }
  .out .fill {
    display: none;
  }
  .out .name,
  .out .total {
    font-size: 24px;
    letter-spacing: 0;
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
  .seal {
    /* Lacra a junção entre a carta e a caixa de pontos, no espaço livre das duas. */
    position: absolute;
    top: -2px;
    right: calc(76px + 3px - 0.5em);
    z-index: 1;
    padding: 0;
    font-size: 34px;
    line-height: 1;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    transition: translate 320ms var(--glide);
  }
  .seal::after {
    content: '';
    position: absolute;
    inset: -5px;
  }
  .seal:disabled {
    cursor: default;
    pointer-events: none;
  }
  .held {
    z-index: 4;
    cursor: grabbing;
    transition: none;
    scale: 1.35;
    filter: drop-shadow(0 8px 8px rgb(3 32 29 / 0.45));
  }
  .aimed .track {
    outline: 4px solid var(--card-back);
    outline-offset: -4px;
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
    animation: burst calc(380ms + 260ms * var(--force)) 220ms linear;
  }

  @keyframes burst {
    15% {
      transform: translateX(calc(9px * var(--force))) rotate(calc(1.1deg * var(--force)));
    }
    35% {
      transform: translateX(calc(-8px * var(--force))) rotate(calc(-0.9deg * var(--force)));
    }
    55% {
      transform: translateX(calc(5px * var(--force)));
    }
    75% {
      transform: translateX(calc(-3px * var(--force)));
    }
  }
  /* A eliminação: a carta salta da mesa, gira no ar e bate virada para baixo. */
  .slam {
    z-index: 2;
  }
  .slam .track {
    animation: slam 1000ms both;
  }
  .slam .who,
  .slam .total {
    animation: settle 1000ms both;
  }
  .slam::after {
    content: '';
    position: absolute;
    inset: 0 82px 0 0;
    border: 2px solid var(--card);
    border-radius: 14px;
    opacity: 0;
    pointer-events: none;
    animation: ring 520ms 730ms var(--glide);
  }
  @keyframes slam {
    0% {
      transform: perspective(900px);
      background: var(--bust);
      animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);
    }
    22% {
      background: var(--bust);
    }
    23% {
      background: var(--card-back);
    }
    42% {
      transform: perspective(900px) translate3d(10px, -34px, 190px) rotateX(200deg) rotateZ(-7deg);
      animation-timing-function: linear;
    }
    58% {
      transform: perspective(900px) translate3d(4px, -38px, 210px) rotateX(330deg) rotateZ(4deg);
      animation-timing-function: cubic-bezier(0.7, 0, 1, 0.6);
    }
    74% {
      transform: perspective(900px) translate3d(0, 3px, -45px) rotateX(360deg);
      animation-timing-function: ease-out;
    }
    85% {
      transform: perspective(900px) translate3d(0, -2px, 14px) rotateX(360deg);
    }
    100% {
      transform: perspective(900px) rotateX(360deg);
      background: var(--card-back);
    }
  }
  @keyframes settle {
    0%,
    20% {
      opacity: 1;
    }
    24%,
    72% {
      opacity: 0;
    }
    78% {
      opacity: 1;
    }
  }
  @keyframes ring {
    from {
      opacity: 0.9;
    }
    to {
      opacity: 0;
      transform: scale(1.07, 1.45);
    }
  }
  .lane.done {
    grid-template-columns: minmax(0, 1fr);
  }
  .done.slam::after {
    right: 0;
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
    .movable .track {
      padding-left: 36px;
    }
    .grip {
      padding-left: 15px;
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
    .seal {
      top: -4px;
      right: calc(120px + 5px - 0.5em);
      font-size: 50px;
    }
    .slam:not(.done)::after {
      right: 130px;
    }
    .lives svg {
      width: 17px;
    }
    .total {
      font-size: 68px;
    }
    .winner {
      max-height: 180px;
    }
    .winner .name {
      font-size: 48px;
    }
    .winner .total {
      font-size: 92px;
    }
    .out .name,
    .out .total {
      font-size: 32px;
    }
  }
</style>
