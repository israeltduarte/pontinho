<script lang="ts">
  import { match } from '../lib/match.svelte';
  import { facts } from '../lib/trivia';
  import { drawFact } from '../lib/trivia-draw';

  /** `idle`: abriu sozinha, e mexer o cursor fecha. Aberta pela lâmpada, espera um toque. */
  let { idle, onclose }: { idle: boolean; onclose: () => void } = $props();

  let index = $state(drawFact(facts.length));
  const fact = $derived(facts[index]!);
  /** Com a explicação aberta, mexer o cursor não fecha mais: dá tempo de ler. */
  let deep = $state(false);
  const another = () => {
    deep = false;
    index = drawFact(facts.length);
  };
  const search = $derived(`https://www.google.com/search?q=${encodeURIComponent(fact.text)}`);

  // Quem assiste recebe rodadas novas com a curiosidade aberta: o placar tem preferência.
  const rounds = match.rounds.length;
  $effect(() => {
    if (match.rounds.length !== rounds) shut();
  });

  let dialog: HTMLDialogElement;
  const open = (node: HTMLDialogElement) => {
    dialog = node;
    node.showModal();
  };
  /** Fechar pelo diálogo devolve o foco ao campo de pontos. */
  const shut = () => dialog.close();
  /** A mesma curiosidade fica na tela até alguém tocar: qualquer lugar fecha, menos "Outra". */
  const touch = (e: MouseEvent) => {
    if (!(e.target as Element).closest('button, a')) shut();
  };
  /** Mexer o cursor fecha, mas dá tempo de chegar aos botões: dentro da faixa, ela espera. */
  const REACH = 900;
  let from: { x: number; y: number } | null = null;
  let inside = false;
  let late = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(timer));
  function move(e: PointerEvent) {
    if (!idle || deep || e.pointerType !== 'mouse') return;
    // O navegador avisa a posição do cursor mesmo parado; só conta se ele andou de verdade.
    from ??= { x: e.screenX, y: e.screenY };
    if (Math.hypot(e.screenX - from.x, e.screenY - from.y) <= 6) return;
    inside = !!(e.target as Element).closest?.('.inside');
    if (late && !inside) return shut();
    timer ??= setTimeout(() => {
      late = true;
      if (!inside && !deep) shut();
    }, REACH);
  }
  /** Começar a digitar os pontos fecha e já conta o número. */
  function key(e: KeyboardEvent) {
    if (!/^\d$/.test(e.key) || match.watching || match.over) return;
    e.preventDefault();
    shut();
    match.press(e.key);
  }
</script>

<svelte:window onkeydown={key} onpointermove={move} onwheel={() => idle && !deep && shut()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Esc faz o mesmo) -->
<dialog {@attach open} {onclose} onclick={touch} aria-label="Curiosidade">
  <div class="inside">
    {#key index}<p class="text" aria-live="polite">{fact.text}</p>{/key}
    {#if deep}<p class="more" aria-live="polite">{fact.more}</p>{/if}
    <div class="actions">
      {#if deep}
        <a href={search} target="_blank" rel="noopener noreferrer">Pesquisar</a>
      {:else}
        <button onclick={() => (deep = true)}>Saiba mais</button>
      {/if}
      <button onclick={another}>Outra</button>
    </div>
  </div>
</dialog>

<style>
  /* Faixa de sombra de ponta a ponta, presa embaixo: o placar continua à vista. */
  dialog {
    width: 100vw;
    max-width: none;
    max-height: 100dvh;
    margin: auto 0 0;
    padding: 0;
    border-radius: 0;
    color: var(--on-table);
    background: linear-gradient(transparent, rgb(2 20 18 / 0.9) 64px, rgb(2 20 18 / 0.94));
  }
  dialog[open] {
    animation: appear 500ms ease-out;
  }
  dialog::backdrop {
    background: none;
  }
  .inside {
    max-width: 920px;
    margin: 0 auto;
    padding: 76px 24px calc(18px + env(safe-area-inset-bottom));
    text-align: center;
  }
  .text {
    font: 650 clamp(25px, 3.2vw, 38px)/1.18 var(--display);
    text-wrap: balance;
    animation: appear 360ms ease-out;
  }
  .more {
    max-width: 62ch;
    margin: 14px auto 0;
    font-size: clamp(17px, 1.6vw, 20px);
    line-height: 1.45;
    text-wrap: pretty;
    animation: appear 360ms ease-out;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 12px;
  }
  button,
  a {
    align-content: center;
    min-width: 116px;
    min-height: 44px;
    padding: 0 14px;
    border-radius: 10px;
    font-size: 17px;
    font-weight: 650;
    color: var(--calm);
    text-decoration: none;
  }
  button:hover,
  a:hover {
    background: rgb(255 255 255 / 0.1);
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
</style>
