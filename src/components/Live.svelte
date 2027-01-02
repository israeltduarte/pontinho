<script lang="ts">
  import { encode } from 'uqr';
  import { publisher } from '../lib/live.svelte';

  let { onclose }: { onclose: () => void } = $props();
  const open = (node: HTMLDialogElement) => {
    node.showModal();
  };

  let copied = $state(false);
  const qr = $derived.by(() => {
    if (!publisher.link) return null;
    const { data, size } = encode(publisher.link, { border: 2 });
    const path = data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join('');
    return { path, size };
  });

  async function send() {
    if (navigator.share) {
      await navigator.share({ title: 'Placar de Pontinho ao vivo', url: publisher.link }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(publisher.link);
      copied = true;
    } catch {
      // Sem acesso à área de transferência: o link está escrito logo acima.
    }
  }
</script>

<dialog {@attach open} {onclose} aria-labelledby="live-title">
  <h2 id="live-title">Placar ao vivo</h2>
  {#if publisher.room && qr}
    <p>Aponte a câmera de outro celular para o código. Quem abre só assiste.</p>
    <svg class="qr" viewBox="0 0 {qr.size} {qr.size}" role="img" aria-label="Código QR do placar"><path d={qr.path} /></svg>
    <p class="link">{publisher.link}</p>
    <p class="status" role="status">
      {#if publisher.status === 'offline'}
        Sem conexão. O placar atualiza quando a internet voltar.
      {:else if publisher.status === 'live'}
        Placar no ar.
      {:else}
        Conectando…
      {/if}
    </p>
    <div>
      <button class="btn btn-quiet" onclick={() => publisher.stop()}>Encerrar</button>
      <button class="btn btn-main" onclick={send}>{copied ? 'Link copiado' : 'Enviar link'}</button>
    </div>
  {:else}
    <p>Os outros acompanham os pontos no próprio celular. Só este aparelho marca.</p>
    <p>Nomes e pontos vão para a internet, visíveis para quem tiver o link. O link para de funcionar ao encerrar, ou 2 dias depois do último ponto.</p>
    <div>
      <button class="btn btn-quiet" onclick={onclose}>Cancelar</button>
      <button class="btn btn-main" onclick={() => publisher.start()}>Começar</button>
    </div>
  {/if}
</dialog>

<style>
  p {
    margin-top: 10px;
    line-height: 1.45;
    color: var(--ink-soft);
  }
  .qr {
    display: block;
    width: min(260px, 100%, 40dvh);
    margin: 12px auto 0;
    fill: var(--ink);
    shape-rendering: crispEdges;
  }
  .link {
    margin-top: 4px;
    font-size: 14px;
    text-align: center;
    overflow-wrap: anywhere;
    user-select: all;
  }
  .status {
    font-weight: 600;
    text-align: center;
    color: var(--ink);
  }
  div {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 20px;
  }
</style>
