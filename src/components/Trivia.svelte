<script lang="ts">
  import { match } from '../lib/match.svelte';
  import { facts } from '../lib/trivia';
  import { drawFact, opensAlone, setOpensAlone } from '../lib/trivia-draw';

  /** `idle`: abriu sozinha, e mexer o cursor já fecha. Aberta pela lâmpada, espera um toque. */
  let { idle, onclose }: { idle: boolean; onclose: () => void } = $props();

  let index = $state(drawFact(facts.length));
  let alone = $state(opensAlone());
  const fact = $derived(facts[index]!);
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
  /** A mesma curiosidade fica na tela até alguém tocar: qualquer lugar fecha, menos "Outra" e a opção. */
  const touch = (e: MouseEvent) => {
    if (!(e.target as Element).closest('button, label')) shut();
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

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Esc e Fechar fazem o mesmo) -->
<dialog
  {@attach open}
  {onclose}
  onkeydown={key}
  onclick={touch}
  aria-labelledby="trivia-title"
>
  <div class="inside">
    <h2 id="trivia-title">Curiosidades</h2>
    {#key index}
      <div class="fact" aria-live="polite">
        <p class="theme">{fact.theme}</p>
        <p class="text">{fact.text}</p>
      </div>
    {/key}
    <label>
      <input type="checkbox" bind:checked={alone} onchange={() => setOpensAlone(alone)} />
      Abrir sozinhas quando a mesa fica parada
    </label>
    <div class="actions">
      <button class="btn btn-quiet" onclick={shut}>Fechar</button>
      <button class="btn btn-main" onclick={another}>Outra</button>
    </div>
  </div>
</dialog>

<style>
  /* O toque fora da caixa chega ao próprio diálogo: por isso, a margem fica dentro. */
  dialog {
    width: min(520px, 100vw - 24px);
    padding: 0;
  }
  .inside {
    padding: 24px;
  }
  .fact {
    display: grid;
    align-content: center;
    gap: 10px;
    /* Altura fixa: os botões não pulam de uma para a outra. */
    min-height: 252px;
    animation: deal 420ms var(--glide);
  }
  .theme {
    font-size: 16px;
    font-weight: 600;
    color: var(--card-back);
  }
  .text {
    font: 650 clamp(25px, 7vw, 32px)/1.2 var(--display);
    text-wrap: pretty;
  }
  label {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    font-size: 15px;
    color: var(--ink-soft);
  }
  input {
    flex: none;
    width: 20px;
    height: 20px;
    accent-color: var(--table);
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1.6fr;
    gap: 8px;
    margin-top: 8px;
  }
</style>
