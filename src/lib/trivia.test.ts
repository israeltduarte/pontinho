import { beforeEach, expect, it, vi } from 'vitest';
import { facts } from './trivia';
import { drawFact, opensAlone, setOpensAlone } from './trivia-draw';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
});

it('tem pelo menos 300, sem repetidas e curtas o bastante para a tela', () => {
  expect(facts.length).toBeGreaterThanOrEqual(300);
  expect(new Set(facts.map((f) => f.text)).size).toBe(facts.length);
  expect(facts.filter((f) => f.text.length > 160)).toEqual([]);
  // A explicação aberta precisa caber na tela de um celular pequeno.
  expect(facts.filter((f) => f.more.length < 40 || f.more.length > 260)).toEqual([]);
});

it('mostra todas antes de repetir', () => {
  const picks = Array.from({ length: 50 }, () => drawFact(50));
  expect(new Set(picks).size).toBe(50);
  expect(drawFact(50)).not.toBe(picks.at(-1));
});

it('guarda a preferência sem perder as já vistas', () => {
  drawFact(2, () => 0);
  setOpensAlone(false);
  expect(opensAlone()).toBe(false);
  expect(drawFact(2)).toBe(1);
  expect(opensAlone()).toBe(false);
});
