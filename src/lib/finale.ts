import { play, type Config, type Game, type Round } from './game';

/**
 * Comemoração da vitória. Refaz a partida que acabou de ser jogada em um mostrador de relógio e a transforma em festa.
 * Tudo é função do tempo, sem estado entre quadros: `draw(t)` desenha qualquer instante.
 */

const GOLD = '#ffd873';
const CALM = '#7fd8ca';
const LAST = '#ffc53d';
const BUST = '#f4695c';
const BACK = '#8e1f2f';
const INK = '#0d2b28';
const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Marcos, em segundos. */
export const T = { dial: 0.5, replay: 1.9, collapse: 8.6, hush: 9.5, bloom: 10.2, scatter: 17.2, end: 18.8 };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const easeOut = (k: number) => 1 - (1 - k) ** 3;
const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const spring = (k: number) => (k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(9 * k));
/** Aleatório estável: o mesmo índice dá sempre o mesmo valor. */
const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

interface Leg {
  from: number;
  raw: number;
  to: number;
  burst: boolean;
  last: boolean;
}
interface Thread {
  name: string;
  start: number;
  legs: Leg[];
  out: boolean;
  winner: boolean;
}

function threads(config: Config, rounds: Round[], game: Game, winnerId: string): Thread[] {
  const stages = rounds.map((_, i) => play(config, rounds.slice(0, i)));
  stages.push(game);
  const totalAt = (id: string, i: number) => stages[i]!.players.find((p) => p.id === id)!;
  return config.seats.map((seat) => {
    const legs: Leg[] = [];
    game.outcomes.forEach((outcome, i) => {
      const raw = outcome.rawTotals[seat.id];
      if (raw === undefined) return;
      const before = totalAt(seat.id, i);
      legs.push({
        from: before.total,
        raw,
        to: totalAt(seat.id, i + 1).total,
        burst: outcome.burst.includes(seat.id),
        last: before.lastLife,
      });
    });
    return {
      name: seat.name,
      start: Math.min(seat.joinedAt ?? 0, rounds.length),
      legs,
      out: !!game.players.find((p) => p.id === seat.id)?.out,
      winner: seat.id === winnerId,
    };
  });
}

/** O tempo da partida acelera: a rodada `n` de `total` acontece neste instante. */
const roundTime = (n: number, total: number) => {
  const p = n / total;
  return T.replay + ((Math.sqrt(1 + 8 * p) - 1) / 2) * (T.collapse - T.replay - 0.2);
};
const roundsAt = (t: number, total: number) => {
  const u = span(t, T.replay, T.collapse - 0.2);
  return ((u + u * u) / 2) * total;
};

type Sprite = HTMLCanvasElement;
function sprite(w: number, h: number, scale: number, paint: (c: CanvasRenderingContext2D) => void): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  paint(c);
  return canvas;
}

export interface Finale {
  draw(t: number): void;
  sound(audio: AudioContext): () => void;
}

export function createFinale(
  canvas: HTMLCanvasElement,
  { config, rounds, winnerId, now }: { config: Config; rounds: Round[]; winnerId: string; now: Date },
): Finale {
  const c = canvas.getContext('2d')!;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;

  const game = play(config, rounds);
  const N = rounds.length;
  const lines = threads(config, rounds, game, winnerId);
  const champion = lines.find((l) => l.winner)!;
  const cx = W / 2;
  const cy = H * 0.47;
  const R = Math.min(W * 0.4, H * 0.3);
  const display = (px: number, weight = 700) => `${weight} ${px}px "Rokkitt Variable", Rockwell, serif`;
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(now);
  const hour = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(now);

  // ---------- peças pré-desenhadas
  const glow = (color: string) =>
    sprite(64, 64, 1, (g) => {
      const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, color);
      fade.addColorStop(0.25, color + 'aa');
      fade.addColorStop(1, color + '00');
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 64);
    });
  const lights = { gold: glow('#ffd873'), calm: glow(CALM), bust: glow(BUST), white: glow('#ffffff') };

  const cw = clamp(Math.min(W, H) * 0.15, 54, 104);
  const ch = cw * 1.42;
  const SUITS = ['♠', '♥', '♣', '♦'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const body = (g: CanvasRenderingContext2D, fill: string) => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(0.5, 0.5, cw - 1, ch - 1, cw * 0.09);
    g.fill();
    g.strokeStyle = 'rgba(3,31,28,.35)';
    g.lineWidth = 1;
    g.stroke();
    if (fill === '#fff') return;
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(cw * 0.06, cw * 0.06, cw * 0.88, ch - cw * 0.12, cw * 0.06);
    g.fill();
  };
  const back = sprite(cw, ch, dpr, (g) => body(g, BACK));
  const faces = Array.from({ length: 52 }, (_, i) =>
    sprite(cw, ch, dpr, (g) => {
      const suit = SUITS[i % 4]! + '\uFE0E';
      body(g, '#fff');
      g.fillStyle = i % 2 ? '#c81e33' : INK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `${cw * 0.56}px serif`;
      g.fillText(suit, cw / 2, ch / 2);
      for (let turn = 0; turn < 2; turn++) {
        g.save();
        if (turn) {
          g.translate(cw, ch);
          g.rotate(Math.PI);
        }
        g.font = display(cw * 0.27);
        g.fillText(RANKS[i % 13]!, cw * 0.18, cw * 0.2);
        g.font = `${cw * 0.18}px serif`;
        g.fillText(suit, cw * 0.18, cw * 0.41);
        g.restore();
      }
    }),
  );

  // ---------- mostrador
  const angle = (n: number) => -Math.PI / 2 + (n / N) * TAU;
  const radius = (total: number) => R * (0.14 + 0.86 * Math.min(total / config.limit, 1.14));
  /** Total do fio a `n` rodadas do começo. Quem estoura toca a borda e volta. */
  function value(line: Thread, n: number): number {
    const at = clamp(n - line.start, 0, line.legs.length);
    const i = Math.min(Math.floor(at), line.legs.length - 1);
    const leg = line.legs[i];
    if (!leg) return 0;
    const f = at - i;
    if (!leg.burst || (line.out && i === line.legs.length - 1)) return mix(leg.from, leg.raw, easeInOut(f));
    return f < 0.8 ? mix(leg.from, leg.raw, easeInOut(f / 0.8)) : mix(leg.raw, leg.to, easeOut((f - 0.8) / 0.2));
  }
  const point = (line: Thread, n: number): [number, number] => {
    const a = angle(n);
    const r = radius(value(line, n));
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const endOf = (line: Thread) => line.start + line.legs.length;

  function light(img: Sprite, x: number, y: number, size: number, alpha: number) {
    if (alpha <= 0.004 || size <= 0) return;
    c.globalAlpha = Math.min(alpha, 1);
    c.drawImage(img, x - size / 2, y - size / 2, size, size);
  }

  /** Fagulhas a partir de um ponto, com gravidade. */
  function sparks(img: Sprite, x: number, y: number, age: number, count: number, speed: number, seed: number, life = 1.3) {
    if (age < 0 || age > life) return;
    for (let i = 0; i < count; i++) {
      const a = noise(seed + i) * TAU;
      const v = speed * (0.3 + noise(seed + i + 99) * 0.9);
      const slow = (1 - Math.exp(-2.6 * age)) / 2.6;
      const fade = 1 - age / (life * (0.5 + noise(seed + i + 7) * 0.5));
      light(img, x + Math.cos(a) * v * slow, y + Math.sin(a) * v * slow + 90 * age * age, 5 + 9 * noise(seed + i + 3), fade);
    }
  }

  function drawDial(t: number) {
    const grow = easeInOut(span(t, T.dial, T.replay - 0.1));
    const gone = 1 - span(t, T.collapse - 0.1, T.collapse + 0.5);
    if (!grow || !gone) return;
    const n = roundsAt(t, N);

    c.globalAlpha = 0.9 * gone;
    c.strokeStyle = '#c3e2de';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(cx, cy, radius(config.limit), -Math.PI / 2, -Math.PI / 2 + TAU * grow);
    c.stroke();
    const ticks = Math.max(12, N <= 30 ? N : 60);
    for (let i = 0; i < ticks; i++) {
      const at = i / ticks;
      if (at > grow) break;
      const a = -Math.PI / 2 + at * TAU;
      const r = radius(config.limit) + 7;
      c.globalAlpha = gone * (at * N <= n && t > T.replay ? 1 : 0.4);
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      c.lineTo(cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9));
      c.stroke();
    }
    // Ponteiro
    const a = angle(n);
    c.globalAlpha = 0.35 * gone * grow;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * radius(config.limit), cy + Math.sin(a) * radius(config.limit));
    c.stroke();

    c.globalAlpha = gone * grow;
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = display(34);
    c.fillText(`Rodada ${clamp(Math.floor(n) + 1, 1, N)}`, cx, cy - R * 1.14 - 48);
  }

  function drawThreads(t: number) {
    if (t < T.replay - 0.2 || t > T.hush) return;
    const n = roundsAt(t, N);
    const step = Math.max(1 / 14, N / 260);
    const fall = easeInOut(span(t, T.collapse, T.hush - 0.1));

    c.globalCompositeOperation = 'lighter';
    for (const line of lines) {
      const end = endOf(line);
      if (n < line.start || !line.legs.length) continue;
      const dead = line.out && n >= end;
      const age = dead ? t - roundTime(end, N) : 0;
      const alpha = (dead ? 1 - span(age, 0, 1.1) : 1) * (line.winner ? 1 : 1 - fall);

      if (alpha > 0) {
        const head = Math.min(n, end);
        for (let i = 0; i < line.legs.length; i++) {
          const from = line.start + i;
          if (from >= head) break;
          const leg = line.legs[i]!;
          c.strokeStyle = dead ? BUST : line.winner && fall ? GOLD : leg.last ? LAST : CALM;
          // Todos os fios chegam de olho no vencedor: o dele engrossa no fim.
          for (const [width, strength] of [[7, 0.16], [2.4, 0.95]] as const) {
            c.lineWidth = width * (line.winner ? 1 + fall : 1);
            c.globalAlpha = alpha * strength;
            c.beginPath();
            for (let k = from; ; k += step) {
              const at = Math.min(k, from + 1, head);
              let [x, y] = point(line, at);
              if (fall && line.winner) {
                // O fio vencedor se enrola até o centro.
                const pull = clamp(fall * 1.5 - (1 - at / N) * 0.5);
                const a = angle(at) + pull * 5;
                const r = Math.hypot(x - cx, y - cy) * (1 - pull);
                x = cx + Math.cos(a) * r;
                y = cy + Math.sin(a) * r;
              }
              if (k === from) c.moveTo(x, y);
              else c.lineTo(x, y);
              if (at === from + 1 || at === head) break;
            }
            c.stroke();
          }
        }
        if (!dead && !fall) {
          const [x, y] = point(line, head);
          light(lights.white, x, y, 26, 0.9);
        }
      }
      line.legs.forEach((leg, i) => {
        if (!leg.burst) return;
        const final = line.out && i === line.legs.length - 1;
        const at = line.start + i + (final ? 1 : 0.8);
        const [x, y] = point(line, at);
        const since = t - roundTime(at, N);
        sparks(lights.bust, x, y, since, final ? 46 : 14, final ? 330 : 170, i * 50 + line.name.length * 13);
        light(lights.bust, x, y, (final ? 190 : 90) * easeOut(span(since, 0, 0.4)), since >= 0 ? 0.8 * (1 - span(since, 0, 0.5)) : 0);
      });
    }

    // Tudo vira um ponto de luz, e o ponto se apaga.
    if (fall) light(lights.gold, cx, cy, mix(20, 130, fall) * (1 - span(t, T.hush - 0.22, T.hush)), fall);
    c.globalCompositeOperation = 'source-over';

    // Nomes na ponta dos fios, afastados uns dos outros.
    if (fall) return;
    c.font = display(18, 650);
    c.textBaseline = 'middle';
    const labels = lines
      .filter((l) => l.legs.length && n >= l.start)
      .map((l) => {
        const end = endOf(l);
        const age = l.out && n >= end ? t - roundTime(end, N) : 0;
        const [x, y] = point(l, Math.min(n, end));
        return { l, age, x, y: y + 160 * age * age, ly: y };
      })
      .filter((p) => p.age < 1.1)
      .sort((p, q) => p.y - q.y);
    labels.forEach((p, i) => {
      const above = labels[i - 1];
      p.ly = above ? Math.max(p.y, above.ly + 19) : p.y;
    });
    const right = Math.cos(angle(n)) < 0.25;
    c.textAlign = right ? 'left' : 'right';
    for (const p of labels) {
      c.globalAlpha = (1 - span(p.age, 0.2, 1.1)) * span(t, T.replay - 0.2, T.replay + 0.3);
      c.fillStyle = p.age ? BUST : '#fff';
      c.fillText(p.l.name, p.x + (right ? 14 : -14), p.ly);
    }
  }

  // ---------- festa
  const inner = Math.min(W * 0.36, H * 0.24);
  let namePx = Math.min(W * 0.2, 150);
  c.font = display(namePx, 750);
  namePx = Math.min(namePx, (namePx * inner * 2.1) / c.measureText(champion.name).width);
  /** Pontinho se joga com dois baralhos. */
  const DECK = 104;
  /** A flor acompanha o formato da tela. */
  const reach = (a: number) => 1 / Math.hypot(Math.cos(a) / (W * 0.6), Math.sin(a) / (H * 0.56));
  const far = Math.hypot(W, H);

  function drawBloom(t: number) {
    if (t < T.bloom) return;
    const age = t - T.bloom;
    const leave = span(t, T.scatter, T.end);
    const shine = easeOut(span(age, 0, 1.2)) * (1 - leave);

    // Vermelho e ouro: a cor da sorte se abre do centro.
    c.save();
    c.globalAlpha = 1 - easeInOut(span(t, T.scatter + 0.2, T.end - 0.1));
    c.beginPath();
    c.arc(cx, cy, far * 0.75 * easeOut(span(age, 0, 0.75)), 0, TAU);
    c.clip();
    const sky = c.createRadialGradient(cx, cy, 0, cx, cy, far * 0.6);
    sky.addColorStop(0, '#d2452f');
    sky.addColorStop(0.45, '#a01c2e');
    sky.addColorStop(1, '#4d0b1c');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    // Raios de sol, lentos, atrás de tudo.
    c.fillStyle = GOLD;
    c.globalAlpha = 0.17 * shine;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + age * 0.07;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
      c.lineTo(cx + Math.cos(a + 0.17) * far, cy + Math.sin(a + 0.17) * far);
      c.fill();
    }
    c.restore();
    c.globalCompositeOperation = 'lighter';
    light(lights.gold, cx, cy, far * 1.1 * easeOut(span(age, 0, 0.9)), 0.4 * shine);
    c.globalCompositeOperation = 'source-over';

    // Os dois baralhos inteiros abrem como um girassol, de dentro para fora.
    const turn = age * 0.13;
    for (let i = DECK - 1; i >= 0; i--) {
      const open = spring(span(age, i * 0.0105, i * 0.0105 + 1.5));
      if (open <= 0) continue;
      const a = i * GOLDEN_ANGLE + turn;
      const breathe = 1 + 0.022 * Math.sin(age * 1.7 - i * 0.12);
      const r = mix(inner, reach(a), Math.sqrt(i / (DECK - 1))) * open * breathe;
      const drop = Math.max(0, t - T.scatter - noise(i) * 0.35);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r + 1500 * drop * drop - 160 * drop;
      if (y > H + ch * 2) continue;
      const flip = easeInOut(span(age, 0.55 + i * 0.013, 1.25 + i * 0.013));
      // Uma onda faz as cartas piscarem o verso, do centro para a borda.
      const wave = span(age, 4.1 + i * 0.011, 4.9 + i * 0.011);
      const turnover = flip * Math.PI + easeInOut(wave) * TAU;
      const face = Math.cos(turnover) < 0;
      const scale = (0.6 + 0.5 * Math.sqrt(i / (DECK - 1))) * clamp(open, 0, 1.2);
      c.save();
      c.globalAlpha = 1;
      c.translate(x, y);
      c.rotate(a + Math.PI / 2 + drop * (noise(i + 5) - 0.5) * 9);
      c.scale(scale * Math.max(0.03, Math.abs(Math.cos(turnover))), scale);
      c.drawImage(face ? faces[(i * 17) % 52]! : back, -cw / 2, -ch / 2, cw, ch);
      c.restore();
    }

    // Miolo escuro para o nome respirar.
    const heart = easeOut(span(age, 0.15, 0.9)) * (1 - leave);
    const halo = c.createRadialGradient(cx, cy, 0, cx, cy, inner * 1.5);
    halo.addColorStop(0, 'rgba(46,6,16,.96)');
    halo.addColorStop(0.62, 'rgba(46,6,16,.88)');
    halo.addColorStop(1, 'rgba(46,6,16,0)');
    c.globalAlpha = heart;
    c.fillStyle = halo;
    c.fillRect(cx - inner * 1.5, cy - inner * 1.5, inner * 3, inner * 3);

    // Ouro subindo.
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) {
      const life = 2.6 + noise(i) * 2.4;
      const k = ((age + noise(i + 40) * life) % life) / life;
      const x = noise(i + 11) * W + Math.sin(age * 1.4 + i) * 14;
      light(lights.gold, x, H * (1.05 - k * 1.15), 5 + 12 * noise(i + 23), shine * Math.sin(k * Math.PI) * 0.9);
    }
    sparks(lights.gold, cx, cy, age, 120, Math.max(W, H) * 1.7, 700, 2.2);
    c.globalCompositeOperation = 'source-over';

    // Nome, letra por letra.
    c.font = display(namePx, 750);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const letters = [...champion.name];
    let x = cx - c.measureText(champion.name).width / 2;
    letters.forEach((letter, i) => {
      const width = c.measureText(letter).width;
      const k = span(age, 0.75 + i * 0.09, 1.35 + i * 0.09);
      if (k > 0) {
        const s = mix(2.6, 1, spring(k));
        c.save();
        c.globalAlpha = clamp(k * 3) * (1 - span(leave, 0, 0.5));
        c.translate(x + width / 2, cy - namePx * 0.12);
        c.scale(s, s);
        c.fillStyle = mix(0, 1, k) < 0.7 ? '#fff' : GOLD;
        c.fillText(letter, -width / 2, 0);
        c.restore();
      }
      x += width;
    });
    const words = span(age, 1.6 + letters.length * 0.09, 2.4 + letters.length * 0.09) * (1 - span(leave, 0, 0.5));
    c.globalAlpha = words;
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.font = display(clamp(namePx * 0.36, 22, 44), 600);
    c.fillText('venceu a partida', cx, cy + namePx * 0.52);
    c.font = '500 14px "Figtree Variable", system-ui, sans-serif';
    c.fillStyle = '#ffe9c0';
    c.fillText(`${date}, ${hour}`, cx, cy + namePx * 0.52 + clamp(namePx * 0.36, 22, 44));
  }

  function draw(t: number) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, W, H);
    c.globalAlpha = easeOut(span(t, 0, 0.7)) * (1 - easeInOut(span(t, T.scatter + 0.4, T.end)));
    c.fillStyle = '#031f1c';
    c.fillRect(0, 0, W, H);
    drawDial(t);
    drawThreads(t);
    drawBloom(t);
    c.globalAlpha = 1;
  }

  // ---------- som, todo sintetizado
  function sound(audio: AudioContext) {
    const t0 = audio.currentTime + 0.05;
    const master = audio.createGain();
    master.gain.value = 0.7;
    const limiter = audio.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    master.connect(limiter).connect(audio.destination);

    const tone = (at: number, freq: number, gain: number, decay: number, type: OscillatorType = 'sine', glide = freq, attack = 0.006) => {
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0 + at);
      if (glide !== freq) osc.frequency.exponentialRampToValueAtTime(glide, t0 + at + decay * 0.8);
      amp.gain.setValueAtTime(0.0001, t0 + at);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + at + attack);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + at + attack + decay);
      osc.connect(amp).connect(master);
      osc.start(t0 + at);
      osc.stop(t0 + at + attack + decay + 0.05);
    };
    const hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    hiss.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
    const wind = (at: number, dur: number, gain: number, from: number, to: number, rising = false) => {
      const src = audio.createBufferSource();
      src.buffer = hiss;
      src.loop = true;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.2;
      filter.frequency.setValueAtTime(from, t0 + at);
      filter.frequency.exponentialRampToValueAtTime(to, t0 + at + dur);
      const amp = audio.createGain();
      amp.gain.setValueAtTime(rising ? 0.0001 : gain, t0 + at);
      amp.gain.exponentialRampToValueAtTime(rising ? gain : 0.0001, t0 + at + dur);
      src.connect(filter).connect(amp).connect(master);
      src.start(t0 + at);
      src.stop(t0 + at + dur);
    };

    const PENTA = [0, 2, 4, 7, 9];
    const note = (i: number, base = 261.63) => base * 2 ** (Math.floor(i / 5) + PENTA[((i % 5) + 5) % 5]! / 12);

    tone(0, 65.4, 0.3, T.hush - 0.5, 'sine', 65.4, 1.6);
    tone(0, 98, 0.16, T.hush - 0.5, 'sine', 98, 2.4);
    // Cada rodada é uma nota; a escala sobe até o fim da partida.
    for (let i = 0; i < N; i++) {
      const at = roundTime(i, N);
      const pitch = note(Math.round((i / Math.max(1, N - 1)) * 12));
      tone(at, pitch, 0.2, 0.7, 'triangle');
      tone(at, 1900, 0.09, 0.03, 'square');
    }
    for (const line of lines) {
      line.legs.forEach((leg, i) => {
        if (!leg.burst) return;
        const final = line.out && i === line.legs.length - 1;
        const at = roundTime(line.start + i + (final ? 1 : 0.8), N);
        wind(at, final ? 0.7 : 0.25, final ? 0.5 : 0.2, final ? 1400 : 2600, 160);
        if (final) tone(at, 220, 0.4, 0.9, 'triangle', 48);
      });
    }
    wind(T.collapse - 0.7, T.hush - T.collapse + 0.65, 0.5, 240, 5200, true);

    // Gongo, grave e acorde aberto.
    tone(T.bloom, 130, 0.9, 1.5, 'sine', 38);
    wind(T.bloom, 1.8, 0.45, 5200, 300);
    [1, 1.483, 1.932, 2.546, 2.63, 3.897].forEach((p, i) => tone(T.bloom, 98 * p, 0.34 / (i + 1), 6.5 - i * 0.6));
    [130.81, 196, 261.63, 329.63, 392, 587.33].forEach((f, i) => {
      tone(T.bloom + 0.05, f, 0.12, 6, 'triangle', f, 0.25);
      tone(T.bloom + 0.05, f * 1.004, 0.07, 6, 'sawtooth', f * 1.004, 0.9);
      tone(T.bloom + 4.1 + i * 0.09, f * 2, 0.2, 2.8, 'triangle');
    });
    [...champion.name].forEach((_, i) => tone(T.bloom + 0.8 + i * 0.09, note(i + 8), 0.24, 1.4, 'triangle'));
    for (let i = 0; i < 26; i++) tone(T.bloom + 2 + i * 0.17, note(10 + Math.floor(noise(i) * 9)), 0.12, 1.3);
    [0, 4, 7, 12].forEach((s) => tone(T.scatter - 0.2, 261.63 * 2 ** (s / 12), 0.14, 2.4, 'triangle', undefined, 0.04));

    return () => {
      master.gain.setTargetAtTime(0, audio.currentTime, 0.12);
      setTimeout(() => limiter.disconnect(), 900);
    };
  }

  return { draw, sound };
}
