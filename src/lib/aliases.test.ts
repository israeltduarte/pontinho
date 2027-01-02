import { expect, it } from 'vitest';
import { mergeNames, playedTogether, ranking, splitName, type PastMatch } from './history';

/** O primeiro nome vence; os outros estouram de primeira. */
const game = (...names: string[]): PastMatch => ({
  savedAt: '2027-01-01T18:00:00Z',
  config: { seats: names.map((name, i) => ({ id: `p${i}`, name })), limit: 100, bursts: 0 },
  rounds: [Object.fromEntries(names.map((_, i) => [`p${i}`, i ? 120 : 0]))],
});
const matches = [game('Jow', 'Isra'), game('Joãozinho', 'Isra'), game('J', 'Isra'), game('Isra', 'Bado')];
const row = (name: string, aliases = {}) => ranking(matches, aliases).find((r) => r.name === name);

it('soma as partidas dos apelidos, inclusive a sequência de vitórias', () => {
  const aliases = mergeNames({}, ['Jow', 'joãozinho ', 'J'], 'Jow');
  expect(row('Jow', aliases)).toMatchObject({ played: 3, wins: 3, streak: 3, nicknames: ['Joãozinho', 'J'] });
  expect(ranking(matches, aliases).map((r) => r.name).sort()).toEqual(['Bado', 'Isra', 'Jow']);
});

it('junta grupos já juntos e troca o nome que fica', () => {
  const aliases = mergeNames(mergeNames({}, ['Jow', 'J'], 'Jow'), ['Jow', 'Joãozinho'], 'Joãozinho');
  expect(row('Joãozinho', aliases)).toMatchObject({ played: 3, wins: 3 });
  expect(row('Jow', aliases)).toBeUndefined();
});

it('separar volta ao ranking de antes', () => {
  const aliases = splitName(mergeNames({}, ['Jow', 'J'], 'Jow'), 'Jow');
  expect(ranking(matches, aliases)).toEqual(ranking(matches));
});

it('quem jogou a mesma partida não é a mesma pessoa', () => {
  expect(playedTogether(matches, ['Jow', 'J'], {})).toBeNull();
  expect(playedTogether(matches, ['Jow', 'Isra'], {})).toEqual(['Jow', 'Isra']);
  const aliases = mergeNames({}, ['Jow', 'J'], 'Jow');
  expect(playedTogether(matches, ['Jow', 'Isra'], aliases)).toEqual(['Jow', 'Isra']);
  // Um apelido reaproveitado por outra pessoa, mais tarde, não conta a partida duas vezes.
  const later = ranking([...matches, game('J', 'Jow')], aliases);
  expect(later.find((r) => r.name === 'Jow')).toMatchObject({ played: 3, wins: 2 });
  expect(later.find((r) => r.name === 'J')).toMatchObject({ played: 1, wins: 1 });
});
