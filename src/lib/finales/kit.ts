import { play, type Config, type Round } from '../game';

/** Peças comuns às comemorações. Cada uma é função do tempo: `draw(t)` desenha qualquer instante. */

export interface Party {
  config: Config;
  rounds: Round[];
  winnerId: string;
  now: Date;
}
export interface Finale {
  /** Duração, em segundos. */
  end: number;
  draw(t: number): void;
  sound(audio: AudioContext): () => void;
}
export type MakeFinale = (canvas: HTMLCanvasElement, party: Party) => Finale;
export type Pen = CanvasRenderingContext2D;
export type Sprite = HTMLCanvasElement;

export const GOLD = '#ffd873';
export const CALM = '#7fd8ca';
export const LAST = '#ffc53d';
export const BUST = '#f4695c';
export const BACK = '#8e1f2f';
export const INK = '#0d2b28';
export const TAU = Math.PI * 2;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const spring = (k: number) => (k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(9 * k));
/** Aleatório estável: o mesmo índice dá sempre o mesmo valor. */
export const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const display = (px: number, weight = 700) => `${weight} ${px}px "Rokkitt Variable", Rockwell, serif`;

export function sprite(w: number, h: number, scale: number, paint: (c: Pen) => void): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  paint(c);
  return canvas;
}

export const glow = (color: string) =>
  sprite(64, 64, 1, (g) => {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, color);
    fade.addColorStop(0.25, color + 'aa');
    fade.addColorStop(1, color + '00');
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  });

export interface Loser {
  name: string;
  /** Total com que saiu. */
  total: number;
}

/** Tela, medidas e dados da partida, na ordem em que cada um saiu. */
export function createStage(canvas: HTMLCanvasElement, { config, rounds, winnerId, now }: Party) {
  const c = canvas.getContext('2d')!;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;

  const { players, outcomes } = play(config, rounds);
  const lastRound = (id: string) => outcomes.reduce((last, o, i) => (id in o.rawTotals ? i : last), -1);
  const losers: Loser[] = players
    .filter((p) => p.id !== winnerId)
    .map((p) => ({ name: p.name, at: lastRound(p.id), total: outcomes[lastRound(p.id)]?.rawTotals[p.id] ?? p.total }))
    .sort((a, b) => a.at - b.at);
  const champion = players.find((p) => p.id === winnerId)!.name;
  const when = `${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(now)}, ${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(now)}`;

  /** Maior letra em que o texto cabe na largura. */
  const fit = (text: string, width: number, max: number, weight = 750) => {
    c.font = display(100, weight);
    return Math.min(max, (width / c.measureText(text).width) * 100);
  };
  const light = (img: Sprite, x: number, y: number, size: number, alpha: number) => {
    if (alpha <= 0.004 || size <= 0) return;
    c.globalAlpha = Math.min(alpha, 1);
    c.drawImage(img, x - size / 2, y - size / 2, size, size);
  };
  const caption = (y: number, alpha: number, color = '#fff') => {
    if (alpha <= 0) return;
    const px = clamp(W * 0.07, 24, 40);
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = display(px, 600);
    c.fillText('venceu a partida', W / 2, y);
    c.font = '500 14px "Figtree Variable", system-ui, sans-serif';
    c.fillText(when, W / 2, y + px);
  };
  const begin = () => {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, W, H);
  };
  /** Abre do escuro e, no fim, fecha deixando ver o placar. */
  const close = (t: number, end: number) => {
    canvas.style.opacity = String(Math.min(span(t, 0, 0.5), 1 - span(t, end - 1, end - 0.05)));
  };
  const vertical = (stops: [number, string][], from = 0, to = H) => {
    const fill = c.createLinearGradient(0, from, 0, to);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    return fill;
  };
  return { c, W, H, dpr, cx: W / 2, far: Math.hypot(W, H), rounds: rounds.length, losers, champion, fit, light, caption, begin, close, vertical };
}

/** Pontos espalhados dentro das letras, a partir do centro do texto. */
export function textPoints(text: string, px: number, count: number): [number, number][] {
  const font = display(px, 800);
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 8;
  const h = Math.ceil(px * 1.3);
  const image = sprite(w, h, 1, (g) => {
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2);
  });
  const { data } = image.getContext('2d')!.getImageData(0, 0, w, h);
  const inside: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]! > 128) inside.push([x - w / 2, y - h / 2]);
  // Sorteia pelo índice, para cobrir todas as letras por igual.
  return Array.from({ length: Math.min(count, inside.length) }, (_, i) => inside[Math.floor(((i + noise(i)) / count) * inside.length) % inside.length]!);
}

const SUITS = ['♠', '♥', '♣', '♦'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function deck(cw: number, scale: number) {
  const ch = cw * 1.42;
  const body = (g: Pen, fill: string) => {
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
  const back = sprite(cw, ch, scale, (g) => body(g, BACK));
  const faces = Array.from({ length: 52 }, (_, i) =>
    sprite(cw, ch, scale, (g) => {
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
  return { cw, ch, back, faces };
}

/** Som todo sintetizado. Os tempos contam do começo da comemoração. */
export function synth(audio: AudioContext, volume = 0.7) {
  const t0 = audio.currentTime + 0.05;
  const master = audio.createGain();
  master.gain.value = volume;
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
  /** Semitons a partir do dó central. */
  const key = (semitones: number) => 261.63 * 2 ** (semitones / 12);
  const chord = (at: number, notes: number[], gain: number, dur: number, type: OscillatorType = 'triangle', attack = 0.25) =>
    notes.forEach((n) => {
      tone(at, key(n), gain, dur, type, undefined, attack);
      tone(at, key(n) * 1.004, gain * 0.5, dur, type, undefined, attack);
    });
  const stop = () => {
    master.gain.setTargetAtTime(0, audio.currentTime, 0.12);
    setTimeout(() => limiter.disconnect(), 900);
  };
  return { tone, wind, key, chord, stop };
}
