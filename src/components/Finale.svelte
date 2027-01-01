<script lang="ts">
  import { onMount } from 'svelte';
  import { audio } from '../lib/audio';
  import { finales } from '../lib/finales';
  import { match } from '../lib/match.svelte';

  let { ondone }: { ondone: () => void } = $props();
  let stage: HTMLButtonElement;
  let canvas: HTMLCanvasElement;
  /** Evita que o toque que fechou a rodada pule tudo sem querer. */
  let skippable = false;

  onMount(() => {
    const result = match.game.result;
    if (result.kind !== 'won') return ondone();
    const finale = (finales[match.finale ?? 0] ?? finales[0]!)(canvas, {
      config: match.config,
      rounds: match.rounds,
      winnerId: result.winner.id,
      now: new Date(),
    });
    const context = audio();
    const hush = context && finale.sound(context);

    stage.focus();
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.max(0, now - start) / 1000;
      skippable = t > 1;
      if (t >= finale.end) return ondone();
      finale.draw(t);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      hush?.();
    };
  });

  const skip = () => skippable && ondone();
</script>

<svelte:window onkeydown={skip} />
<button bind:this={stage} onclick={skip} aria-label="Pular a comemoração">
  <canvas bind:this={canvas}></canvas>
</button>

<style>
  button {
    position: fixed;
    inset: 0;
    z-index: 10;
    padding: 0;
    outline: none;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
