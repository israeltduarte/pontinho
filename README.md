# Pontinho

Placar de Pontinho para usar na mesa: https://izzr-pontinho.pages.dev Feito com Svelte 5, TypeScript e Vite.

```bash
npm install
npm start      # desenvolvimento
npm test       # regras do jogo
npm run build  # gera dist
npm run publicar  # testa, compila e publica na Cloudflare
```

Para testar o placar ao vivo no computador:

```bash
npm run build
npx wrangler@4 d1 migrations apply pontinho --local
npx wrangler@4 pages dev
```

## Regras

- Quem chega ao limite (100 por padrão) estoura.
- Quem estoura perde uma vida e volta com o maior total válido da mesa.
- Sem vidas sobrando, o próximo estouro elimina.
- Quem entra no meio começa com o maior total da mesa e todas as vidas.
- A vez de dar as cartas anda uma cadeira por rodada e pula quem saiu. Ordem e vez se ajustam em Ajustes.
- Se só um jogador fica abaixo do limite, ele vence na hora, mesmo que os outros tenham vidas.
- Se todos pontuaram e só um campo está vazio, esse jogador bateu e recebe 0.

## Código

- `src/lib/game.ts`: regras, em funções puras. A partida é recalculada a partir das rodadas.
- `src/lib/match.svelte.ts`: estado da tela, salvo no `localStorage`.
- `src/lib/history.ts` e `titles.ts`: ranking e títulos, também em funções puras.
- `src/lib/live.svelte.ts` e `functions/api/mesa/`: placar ao vivo. Quem marca publica no banco D1; quem assiste consulta a cada 2,5 s.
- `src/sw.js`: abre o app sem internet. A lista de arquivos entra no build.
- `src/components/`: interface.

Os testes comparam as regras com a lógica da versão antiga (Angular) em partidas aleatórias.
