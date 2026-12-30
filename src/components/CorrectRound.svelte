<script lang="ts">
  import { untrack } from 'svelte';
  import { correctRound } from '../lib/game';
  import { match } from '../lib/match.svelte';

  let { index, onclose }: { index: number; onclose: () => void } = $props();

  // O diálogo nasce para uma rodada só e guarda os pontos originais dela.
  const original = untrack(() => match.rounds[index]!);
  const players = match.config.seats.filter((s) => s.id in original);
  let points = $state<Record<string, string>>(
    Object.fromEntries(players.map((p) => [p.id, String(original[p.id])])),
  );

  const complete = $derived(players.every((p) => points[p.id]));
  const fixed = $derived(Object.fromEntries(players.map((p) => [p.id, Number(points[p.id])])));
  const effects = $derived(complete ? correctRound(match.config, match.rounds, index, fixed).effects : []);

  function save(e: SubmitEvent) {
    e.preventDefault();
    if (!complete) return;
    match.correct(index, fixed);
    onclose();
  }

  const open = (node: HTMLDialogElement) => {
    node.showModal();
  };
</script>

<dialog {@attach open} {onclose} aria-labelledby="correct-title">
  <form onsubmit={save}>
    <h2 id="correct-title">Corrigir rodada {index + 1}</h2>
    <ul>
      {#each players as p (p.id)}
        <li>
          <label for="fix-{p.id}">{p.name}</label>
          <input
            id="fix-{p.id}"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            value={points[p.id]}
            onfocus={(e) => e.currentTarget.select()}
            oninput={(e) => {
              const digits = e.currentTarget.value.replace(/\D/g, '').slice(0, 4);
              points[p.id] = digits && String(Number(digits));
              e.currentTarget.value = points[p.id]!;
            }}
          />
        </li>
      {/each}
    </ul>

    <div role="status">
      {#if !complete}
        <p class="note">Preencha os pontos de todos.</p>
      {:else if effects.length}
        <p class="note">{effects.join(' ')}</p>
      {/if}
    </div>

    <div class="actions">
      <button type="button" class="btn btn-quiet" onclick={onclose}>Cancelar</button>
      <button class="btn btn-main" disabled={!complete}>Salvar correção</button>
    </div>
  </form>
</dialog>

<style>
  form {
    display: grid;
    gap: 18px;
  }
  ul {
    display: grid;
    gap: 8px;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 96px;
    align-items: center;
    gap: 12px;
  }
  label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 650 23px/1.2 var(--display);
  }
  input {
    width: 100%;
    height: 50px;
    border: 1.5px solid #a9c2be;
    border-radius: 10px;
    text-align: center;
    font: 650 25px/1 var(--display);
    background: var(--card);
  }
  .note {
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 15px;
    line-height: 1.4;
    background: #ffedc2;
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1.6fr;
    gap: 8px;
  }
  .btn:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
