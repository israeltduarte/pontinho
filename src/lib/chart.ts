import { play, type Config, type Round } from './game';

/** Gráfico da partida: uma volta no mostrador é o jogo inteiro, e a borda é o limite de pontos. */

const TAU = Math.PI * 2;
const GOLD = '#ffd873';
const BUST = '#f4695c';
const COLORS = ['#7fd8ca', '#ff9ad5', '#8fc1ff', '#ffa45c', '#c3a6ff', '#a6e36e', '#ff8578', '#f2f0e6', '#5fd0ff', '#d9b38c'];

interface Leg {
  from: number;
  raw: number;
  to: number;
  burst: boolean;
  last: boolean;
}
export interface Line {
  name: string;
  color: string;
  start: number;
  legs: Leg[];
  out: boolean;
  winner: boolean;
}

export function matchLines(config: Config, rounds: Round[], winnerId?: string): Line[] {
  const game = play(config, rounds);
  const winner = winnerId ?? (game.result.kind === 'won' ? game.result.winner.id : null);
  const stages = rounds.map((_, i) => play(config, rounds.slice(0, i)));
  stages.push(game);
  const playerAt = (id: string, i: number) => stages[i]!.players.find((p) => p.id === id)!;
  let used = 0;
  return config.seats.map((seat) => {
    const legs: Leg[] = [];
    game.outcomes.forEach((outcome, i) => {
      const raw = outcome.rawTotals[seat.id];
      if (raw === undefined) return;
      const before = playerAt(seat.id, i);
      legs.push({ from: before.total, raw, to: playerAt(seat.id, i + 1).total, burst: outcome.burst.includes(seat.id), last: before.lastLife });
    });
    const won = seat.id === winner;
    return {
      name: seat.name,
      color: won ? GOLD : COLORS[used++ % COLORS.length]!,
      start: Math.min(seat.joinedAt ?? 0, rounds.length),
      legs,
      out: playerAt(seat.id, rounds.length).out,
      winner: won,
    };
  });
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

/** Total da linha a `n` rodadas do começo. Quem estoura passa da borda e volta. */
export function valueAt(line: Line, n: number): number {
  const at = Math.min(line.legs.length, Math.max(0, n - line.start));
  const i = Math.min(Math.floor(at), line.legs.length - 1);
  const leg = line.legs[i];
  if (!leg) return 0;
  const f = at - i;
  if (!leg.burst || (line.out && i === line.legs.length - 1)) return mix(leg.from, leg.raw, easeInOut(f));
  return f < 0.8 ? mix(leg.from, leg.raw, easeInOut(f / 0.8)) : mix(leg.raw, leg.to, 1 - (1 - (f - 0.8) / 0.2) ** 3);
}

const display = (px: number, weight = 700) => `${weight} ${px}px "Rokkitt Variable", Rockwell, serif`;
const ui = (px: number, weight = 500) => `${weight} ${px}px "Figtree Variable", system-ui, sans-serif`;

export function paintDial(
  c: CanvasRenderingContext2D,
  lines: Line[],
  config: Config,
  total: number,
  { cx, cy, R }: { cx: number; cy: number; R: number },
  alpha = 1,
) {
  const angle = (n: number) => -Math.PI / 2 + (n / total) * TAU;
  const radius = (points: number) => R * (0.14 + 0.86 * Math.min(points / config.limit, 1.14));
  const point = (line: Line, n: number): [number, number] => {
    const r = radius(valueAt(line, n));
    return [cx + Math.cos(angle(n)) * r, cy + Math.sin(angle(n)) * r];
  };
  const thin = R / 150;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = '#c3e2de';
  c.globalAlpha = 0.25 * alpha;
  c.lineWidth = Math.max(1, thin * 0.7);
  c.beginPath();
  c.arc(cx, cy, radius(config.limit / 2), 0, TAU);
  c.stroke();
  c.globalAlpha = 0.9 * alpha;
  c.lineWidth = Math.max(1.5, thin);
  c.beginPath();
  c.arc(cx, cy, radius(config.limit), 0, TAU);
  c.stroke();

  // Cada número fica onde a rodada termina.
  const every = Math.ceil(total / 16);
  c.fillStyle = '#c3e2de';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = ui(Math.max(12, R * 0.07), 600);
  for (let n = every; n <= total; n += every) {
    const r = radius(config.limit * 1.14) + Math.max(13, R * 0.075);
    c.fillText(String(n), cx + Math.cos(angle(n)) * r, cy + Math.sin(angle(n)) * r);
  }

  const step = Math.max(1 / 24, total / 600);
  // O vencedor por último, por cima de todos.
  for (const line of [...lines].sort((a, b) => Number(a.winner) - Number(b.winner))) {
    if (!line.legs.length) continue;
    const end = line.start + line.legs.length;
    c.strokeStyle = line.color;
    for (const [width, strength] of [[line.winner ? 11 : 7, 0.18], [line.winner ? 4 : 2.6, 1]] as const) {
      c.lineWidth = width * thin;
      c.globalAlpha = strength * alpha;
      c.beginPath();
      for (let n = line.start; ; n = Math.min(n + step, end)) {
        c.lineTo(...point(line, n));
        if (n >= end) break;
      }
      c.stroke();
    }
    c.globalAlpha = alpha;
    line.legs.forEach((leg, i) => {
      if (!leg.burst) return;
      const final = line.out && i === line.legs.length - 1;
      const [x, y] = point(line, line.start + i + (final ? 1 : 0.8));
      c.fillStyle = BUST;
      c.strokeStyle = '#fff';
      c.lineWidth = thin * 1.2;
      c.beginPath();
      c.arc(x, y, thin * 4, 0, TAU);
      c.fill();
      c.stroke();
    });
    if (!line.out) {
      const [x, y] = point(line, end);
      c.fillStyle = line.color;
      c.beginPath();
      c.arc(x, y, thin * 5, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

/** Nomes com a cor de cada linha, em duas colunas: o vencedor primeiro, depois quem durou mais. */
export function paintLegend(
  c: CanvasRenderingContext2D,
  lines: Line[],
  { x, y, w, row }: { x: number; y: number; w: number; row: number },
  alpha = 1,
) {
  const last = (l: Line) => l.start + l.legs.length;
  const order = lines.filter((l) => l.legs.length).sort((a, b) => Number(b.winner) - Number(a.winner) || last(b) - last(a));
  const gap = w * 0.05;
  const col = (w - gap) / 2;
  const px = row * 0.62;
  c.save();
  c.globalAlpha = alpha;
  c.textBaseline = 'middle';
  order.forEach((line, i) => {
    const left = x + (i % 2) * (col + gap);
    const middle = y + (Math.floor(i / 2) + 0.5) * row;
    c.fillStyle = line.color;
    c.beginPath();
    c.arc(left + px * 0.35, middle, px * 0.35, 0, TAU);
    c.fill();
    const total = String(line.legs.at(-1)!.raw);
    c.textAlign = 'right';
    c.fillStyle = '#c3e2de';
    c.font = display(px, 600);
    c.fillText(total, left + col, middle);
    const room = col - px * 1.5 - c.measureText(total).width;
    c.textAlign = 'left';
    c.fillStyle = '#fff';
    c.font = display(px);
    const wide = c.measureText(line.name).width;
    if (wide > room) c.font = display((px * room) / wide);
    c.fillText(line.name, left + px, middle);
  });
  c.restore();
}

/** O gráfico como imagem, para ver na tela e salvar. */
export async function chartImage(config: Config, rounds: Round[], when: Date): Promise<File> {
  await Promise.all([document.fonts.load(display(40)), document.fonts.load(ui(30))]);
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const lines = matchLines(config, rounds);
  const winner = lines.find((l) => l.winner);
  const over = play(config, rounds).result.kind !== 'playing';

  c.fillStyle = '#031f1c';
  c.fillRect(0, 0, W, H);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  const title = winner ? `${winner.name} venceu!` : over ? 'Empate' : 'Partida sem fim';
  c.font = display(84, 750);
  c.font = display(Math.min(84, (84 * (W - 120)) / c.measureText(title).width), 750);
  c.fillText(title, W / 2, 84);
  c.fillStyle = '#c3e2de';
  c.font = ui(30);
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(when);
  c.fillText(`Pontinho, ${date}. ${rounds.length} ${rounds.length === 1 ? 'rodada' : 'rodadas'}`, W / 2, 150);

  paintDial(c, lines, config, rounds.length, { cx: W / 2, cy: 622, R: 345 });
  const rows = Math.ceil(lines.length / 2);
  paintLegend(c, lines, { x: 70, y: 1084, w: W - 140, row: Math.min(66, 226 / rows) });

  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('toBlob'))), 'image/png'));
  return new File([blob], 'pontinho-grafico.png', { type: 'image/png' });
}
