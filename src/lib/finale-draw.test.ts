import { beforeEach, expect, it, vi } from 'vitest';
import { FINALES, drawFinale } from './finale-draw';
import { finales } from './finales';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
});

it('sorteia entre todas as que existem', () => expect(finales).toHaveLength(FINALES));

it('mostra todas as novas antes de repetir', () => {
  const first = Array.from({ length: FINALES - 1 }, () => drawFinale());
  expect(new Set(first).size).toBe(FINALES - 1);
  expect(first).not.toContain(0);
});

it('nunca sai a mesma duas vezes seguidas', () => {
  const picks = Array.from({ length: 80 }, () => drawFinale());
  picks.slice(1).forEach((pick, i) => expect(pick).not.toBe(picks[i]));
});

it('funciona sem armazenamento', () => {
  vi.stubGlobal('localStorage', undefined);
  expect(drawFinale(() => 0.999)).toBe(FINALES - 1);
});
