<script module lang="ts">
  /** Borda ondulada, como lacre de cera: o raio sobe e desce 14 vezes na volta. */
  const edge =
    Array.from({ length: 112 }, (_, i) => {
      const a = (i / 112) * Math.PI * 2;
      const r = 22.2 + 1.7 * Math.cos(a * 14);
      return `${i ? 'L' : 'M'}${(24 + r * Math.cos(a)).toFixed(2)} ${(24 + r * Math.sin(a)).toFixed(2)}`;
    }).join('') + 'z';
</script>

<script lang="ts">
  /** `stamp`: bate na carta ao aparecer. */
  let { stamp = false }: { stamp?: boolean } = $props();
</script>

<svg class={{ stamp }} viewBox="0 0 48 48" aria-hidden="true">
  <path class="wax" d={edge} />
  <circle class="ring" cx="24" cy="24" r="18" />
  <g transform="translate(24 24) scale(1.2) translate(-24 -24.5)">
    <rect class="card" x="13.5" y="14.5" width="13" height="18" rx="2" transform="rotate(-16 20 32)" />
    <rect class="card" x="21" y="14.5" width="13" height="18" rx="2" transform="rotate(12 27.5 32)" />
    <path
      class="pip"
      transform="rotate(12 27.5 32) translate(27.5 23.5)"
      d="M0-5C1.6-2.6 4.4-1.4 4.4 1.1 4.4 3.4 1.7 3.9.7 2.3L1.5 5h-3l.8-2.7C-1.7 3.9-4.4 3.4-4.4 1.1-4.4-1.4-1.6-2.6 0-5z"
    />
  </g>
</svg>

<style>
  svg {
    display: block;
    width: 1em;
    height: 1em;
    overflow: visible;
    transform: rotate(-10deg);
  }
  .wax {
    fill: var(--card-back);
    stroke: var(--card);
    stroke-width: 2;
  }
  .ring {
    fill: none;
    stroke: #e58a93;
    stroke-width: 1.3;
  }
  .card {
    fill: var(--card);
    stroke: var(--card-back);
    stroke-width: 1.5;
  }
  .pip {
    fill: var(--card-back);
  }
  /* Espera a viagem entre as linhas acabar e então bate. */
  .stamp {
    animation: stamp 420ms 640ms var(--glide) backwards;
  }
  @keyframes stamp {
    0% {
      transform: rotate(14deg) scale(1);
    }
    35% {
      transform: rotate(16deg) scale(1.7);
    }
    65% {
      transform: rotate(-12deg) scale(0.86);
    }
  }
</style>
