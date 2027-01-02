<script lang="ts">
  import { match } from '../lib/match.svelte';
  import { facts } from '../lib/trivia';
  import { drawFact } from '../lib/trivia-draw';

  /** `idle`: abriu sozinha, e mexer o cursor já fecha. Aberta pela lâmpada, espera um toque. */
  let { idle, onclose }: { idle: boolean; onclose: () => void } = $props();

  let index = $state(drawFact(facts.length));
  const another = () => (index = drawFact(facts.length));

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
    if (!(e.target as Element).closest('button')) shut();
  };
  /** O navegador avisa a posição do cursor mesmo parado; só conta se ele andou de verdade. */
  let from: { x: number; y: number } | null = null;
  function move(e: PointerEvent) {
    if (!idle || e.pointerType !== 'mouse') return;
    from ??= { x: e.screenX, y: e.screenY };
    if (Math.hypot(e.screenX - from.x, e.screenY - from.y) > 6) shut();
  }
  /** Começar a digitar os pontos fecha e já conta o número. */
  function key(e: KeyboardEvent) {
    if (!/^\d$/.test(e.key) || match.watching || match.over) return;
    e.preventDefault();
    shut();
    match.press(e.key);
  }
</script>

<svelte:window onpointermove={move} onwheel={() => idle && shut()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Esc faz o mesmo) -->
<dialog {@attach open} {onclose} onkeydown={key} onclick={touch} aria-label="Curiosidade">
  <div class="inside">
    {#key index}<p class="text" aria-live="polite">{facts[index]}</p>{/key}
    <button onclick={another}>Outra</button>
  </div>
</dialog>

<style>
  /* Faixa de ponta a ponta, presa embaixo: o placar continua à vista. */
  dialog {
    width: 100vw;
    max-width: none;
    margin: auto 0 clamp(40px, 9dvh, 88px);
    padding: 0;
    border-radius: 0;
    box-shadow:
      0 0 10px rgb(3 32 29 / 0.35),
      0 8px 56px rgb(3 32 29 / 0.7);
  }
  dialog[open] {
    animation: unroll 520ms var(--glide);
  }
  dialog::backdrop {
    background: none;
  }
  .inside {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px 32px;
    max-width: 1100px;
    margin: 0 auto;
    padding: 26px 24px;
  }
  .text {
    font: 650 clamp(24px, 3.2vw, 36px)/1.2 var(--display);
    text-wrap: pretty;
    animation: appear 360ms ease-out;
  }
  button {
    flex: none;
    min-height: 44px;
    margin-right: -12px;
    padding: 0 12px;
    border-radius: 10px;
    font-size: 17px;
    font-weight: 650;
    color: var(--table);
  }
  @media (max-width: 599px) {
    .inside {
      flex-direction: column;
      align-items: stretch;
      padding: 22px 20px 10px;
    }
    button {
      align-self: end;
    }
  }
  @keyframes unroll {
    from {
      transform: translateX(-100%);
    }
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
</style>
