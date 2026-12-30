# Pontinho

Placar de Pontinho para usar na mesa: https://izzr-pontinho.pages.dev Feito com Svelte 5, TypeScript e Vite.

```bash
npm install
npm start      # desenvolvimento
npm test       # regras do jogo
npm run build  # gera dist
npm run publicar  # testa, compila e publica na Cloudflare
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
- `src/components/`: interface.

Os testes comparam as regras com a lógica da versão antiga (Angular) em partidas aleatórias.
