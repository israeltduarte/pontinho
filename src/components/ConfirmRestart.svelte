<script lang="ts">
  import { match } from '../lib/match.svelte';

  let { onclose }: { onclose: () => void } = $props();
  const open = (node: HTMLDialogElement) => {
    node.showModal();
  };

  function restart() {
    match.restart();
    onclose();
  }
</script>

<dialog {@attach open} {onclose} aria-labelledby="restart-title">
  <h2 id="restart-title">Começar outro jogo?</h2>
  <p>Os pontos desta partida serão apagados. Jogadores e ajustes ficam.</p>
  <div>
    <button class="btn btn-quiet" onclick={onclose}>Cancelar</button>
    <button class="btn btn-main" onclick={restart}>Novo jogo</button>
  </div>
</dialog>

<style>
  p {
    margin: 10px 0 20px;
    line-height: 1.45;
    color: var(--ink-soft);
  }
  div {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
</style>
