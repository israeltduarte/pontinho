import type { Game } from './game';
import { standings, type Title } from './titles';

const W = 1080;
const H = 1350;
const PAD = 72;

/** Desenha o placar final em uma imagem para mandar no grupo. */
export async function resultImage(game: Game, titles: Title[], when: Date): Promise<File> {
  const display = (px: number, weight = 700) => `${weight} ${px}px "Rokkitt Variable", Rockwell, serif`;
  const ui = (px: number, weight = 500) => `${weight} ${px}px "Figtree Variable", system-ui, sans-serif`;
  await Promise.all([document.fonts.load(display(40)), document.fonts.load(ui(30))]);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const fit = (text: string, px: number, max: number, font: (px: number) => string) => {
    c.font = font(px);
    const width = c.measureText(text).width;
    if (width > max) c.font = font((px * max) / width);
  };
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, 24);
    c.fill();
  };

  c.fillStyle = '#0b5a54';
  c.fillRect(0, 0, W, H);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#c3e2de';
  c.font = ui(32);
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(when);
  const rounds = game.outcomes.length;
  c.fillText(`Pontinho, ${date}. ${rounds} ${rounds === 1 ? 'rodada' : 'rodadas'}`, PAD, 112);
  c.fillStyle = '#fff';
  const headline = game.result.kind === 'won' ? `${game.result.winner.name} venceu!` : 'Empate';
  fit(headline, 132, W - PAD * 2, (px) => display(px, 750));
  c.fillText(headline, PAD, 236);

  const order = standings(game);
  const top = 296;
  const gap = 14;
  const row = Math.min(150, (H - PAD - top - gap * (order.length - 1)) / order.length);
  const scale = row / 150;
  order.forEach((p, i) => {
    const y = top + i * (row + gap);
    const won = game.result.kind === 'won' && game.result.winner.id === p.id;
    box(PAD, y, W - PAD * 2, row, won ? '#7fd8ca' : '#fff');
    c.fillStyle = '#0d2b28';
    c.textAlign = 'right';
    c.font = display(76 * scale);
    c.fillText(String(p.total), W - PAD - 36, y + row / 2 + 24 * scale);
    c.textAlign = 'left';
    const title = titles.find((t) => t.id === p.id);
    const room = W - PAD * 2 - 260;
    fit(p.name, 56 * scale, room, (px) => display(px));
    c.fillText(p.name, PAD + 36, y + row / 2 + (title ? -4 : 18) * scale);
    if (title) {
      c.fillStyle = '#35524f';
      const line = `${title.title}: ${title.detail[0]!.toLowerCase()}${title.detail.slice(1)}`;
      fit(line, 31 * scale, room, (px) => ui(px, 550));
      c.fillText(line, PAD + 36, y + row / 2 + 42 * scale);
    }
  });

  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('toBlob'))), 'image/png'));
  return new File([blob], 'pontinho.png', { type: 'image/png' });
}

/** Abre o menu de compartilhar; sem ele, baixa a imagem. */
export async function shareImage(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
