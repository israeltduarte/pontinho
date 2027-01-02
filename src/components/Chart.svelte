<script lang="ts">
  import { chartImage } from '../lib/chart';
  import type { Config, Round } from '../lib/game';
  import { shareImage } from '../lib/result-image';

  let { config, rounds, when, onclose }: { config: Config; rounds: Round[]; when: Date; onclose: () => void } = $props();

  let image = $state.raw<{ file: File; url: string } | null>(null);
  let failed = $state(false);
  $effect(() => {
    let url = '';
    let current = true;
    chartImage(config, rounds, when).then(
      (file) => {
        if (!current) return;
        url = URL.createObjectURL(file);
        image = { file, url };
      },
      () => (failed = true),
    );
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  });

  const open = (node: HTMLDialogElement) => {
    node.showModal();
  };
</script>

<dialog {@attach open} {onclose} aria-labelledby="chart-title">
  <h2 id="chart-title">Gráfico da partida</h2>
  <p>Uma volta é a partida inteira. A borda é o limite de {config.limit} pontos, e os pontos vermelhos são os estouros.</p>
  <div class="frame">
    {#if image}<img src={image.url} alt="Pontos de cada jogador ao longo de {rounds.length} rodadas" />
    {:else if failed}<p role="alert">Este navegador não conseguiu desenhar o gráfico.</p>{/if}
  </div>
  <div class="actions">
    <button class="btn btn-quiet" onclick={onclose}>Fechar</button>
    <button class="btn btn-main" disabled={!image} onclick={() => image && shareImage(image.file)}>Salvar imagem</button>
  </div>
</dialog>

<style>
  p {
    margin: 8px 0 14px;
    font-size: 15px;
    line-height: 1.4;
    color: var(--ink-soft);
  }
  .frame {
    display: grid;
    place-items: center;
    max-height: 62dvh;
    aspect-ratio: 4 / 5;
    margin: 0 auto;
    overflow: hidden;
    border-radius: 14px;
    background: #031f1c;
  }
  .frame p {
    padding: 20px;
    color: #fff;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1.6fr;
    gap: 8px;
    margin-top: 14px;
  }
  .btn:disabled {
    opacity: 0.5;
  }
</style>
