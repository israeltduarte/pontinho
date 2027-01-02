import { TAU, clamp, createStage, display, easeInOut, easeOut, mix, noise, span, spring, synth, type MakeFinale, type Pen } from './kit';

/** Cinema mudo: a partida vira comédia em preto e branco, até o vencedor trazer a cor. */
const T = { title: 2.1, gags: 4.5, then: 10.3, stage: 12, color: 13.9, iris: 18.3, fim: 19.2, end: 20.6 };

interface Look {
  wall: string;
  curtain: string;
  fold: string;
  floor: string;
  card: string;
  ink: string;
  suit: string;
  hat: string;
  band: string;
  lamp: string;
  trim: string;
  party: string[];
}
const GREY: Look = {
  wall: '#3c3a36', curtain: '#55524c', fold: '#3f3c38', floor: '#8d897f', card: '#f1ede1', ink: '#161513', suit: '#45423d',
  hat: '#1a1917', band: '#8a867c', lamp: '#fffbe9', trim: '#c9c4b5', party: ['#e7e3d6', '#a5a196', '#6d6a63'],
};
const COLOR: Look = {
  wall: '#123f5c', curtain: '#b3172b', fold: '#7d0d1e', floor: '#d08a3e', card: '#fffdf5', ink: '#0d2b28', suit: '#d3182f',
  hat: '#17152e', band: '#f2b632', lamp: '#fff3b8', trim: '#f2b632', party: ['#ffd23f', '#3bceac', '#ee4266', '#4d9de0', '#ff8c42'],
};
const PAPER = '#f1ede1';

export const silent: MakeFinale = (canvas, party) => {
  const { c, W, H, cx, champion, losers, rounds, fit, begin, close } = createStage(canvas, party);
  const far = Math.hypot(W, H);
  const floor = H * 0.72;
  const tall = Math.min(H * (W > H ? 0.24 : 0.3), W * 0.52);
  const each = (T.then - T.gags) / losers.length;

  const write = (text: string, y: number, max: number, color = PAPER, weight = 650) => {
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = display(fit(text, W * 0.8, max, weight), weight);
    c.fillText(text, cx, y);
  };
  function board(lines: [string, number][]) {
    c.fillStyle = '#12110f';
    c.fillRect(0, 0, W, H);
    const w = Math.min(W * 0.92, H * 1.2);
    const h = Math.min(H * 0.62, w * 1.05);
    c.strokeStyle = PAPER;
    for (const [inset, width] of [[0, 3], [9, 1]] as const) {
      c.lineWidth = width;
      c.beginPath();
      c.roundRect(cx - w / 2 + inset, H / 2 - h / 2 + inset, w - inset * 2, h - inset * 2, 14);
      c.stroke();
    }
    const gap = Math.min(h / (lines.length + 1), 86);
    lines.forEach(([text, max], i) => write(text, H / 2 + (i - (lines.length - 1) / 2) * gap, max));
  }

  function theatre(look: Look, open: number) {
    c.fillStyle = look.wall;
    c.fillRect(0, 0, W, H);
    c.fillStyle = look.lamp;
    c.globalAlpha = 0.2;
    c.beginPath();
    c.moveTo(cx - W * 0.06, 0);
    c.lineTo(cx + W * 0.06, 0);
    c.lineTo(cx + tall * 1.1, floor + tall * 0.2);
    c.lineTo(cx - tall * 1.1, floor + tall * 0.2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = look.floor;
    c.fillRect(0, floor, W, H - floor);
    c.strokeStyle = look.ink;
    c.globalAlpha = 0.25;
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = -8; i <= 8; i++) {
      c.moveTo(cx + i * W * 0.07, floor);
      c.lineTo(cx + i * W * 0.14, H);
    }
    c.stroke();
    c.globalAlpha = 1;
    // Cortina
    const width = mix(W * 0.52, W * 0.13, open);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? look.fold : look.curtain;
        const x0 = (i / 6) * width;
        const x1 = ((i + 1) / 6) * width + 1;
        c.beginPath();
        const at = (x: number) => (side < 0 ? x : W - x);
        c.moveTo(at(x0), 0);
        c.lineTo(at(x1), 0);
        c.quadraticCurveTo(at(x1 * (1 + 0.12 * open)), floor * 0.6, at(x1), floor + H * 0.05);
        c.lineTo(at(x0), floor + H * 0.05);
        c.fill();
      }
    }
    const scallop = W / 8;
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? look.fold : look.curtain;
      c.beginPath();
      c.ellipse((i + 0.5) * scallop, H * 0.05, scallop * 0.56, H * 0.075, 0, 0, TAU);
      c.fill();
      c.strokeStyle = look.trim;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse((i + 0.5) * scallop, H * 0.05, scallop * 0.5, H * 0.07, 0, 0.1, Math.PI - 0.1);
      c.stroke();
    }
    for (let i = 0; i < 9; i++) {
      c.fillStyle = look.lamp;
      c.beginPath();
      c.arc(((i + 0.5) / 9) * W, H - 12, Math.min(W * 0.03, 16), Math.PI, 0);
      c.fill();
    }
  }

  type Mood = 'proud' | 'shock' | 'happy';
  /** Carta com pernas. `walk` é a fase do passo; 0 fica parada. */
  function actor(look: Look, x: number, y: number, h: number, name: string, suit: string, walk: number, mood: Mood, { hat = 0, arms = 0, tilt = 0, wink = false } = {}) {
    const w = h * 0.62;
    const leg = h * 0.3;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = look.ink;
    c.lineWidth = h * 0.035;
    for (const side of [-1, 1]) {
      const swing = walk ? Math.sin(walk + (side > 0 ? Math.PI : 0)) : 0;
      const fx = side * w * 0.2 + swing * h * 0.13;
      const fy = walk ? -Math.max(0, Math.cos(walk + (side > 0 ? Math.PI : 0))) * h * 0.06 : 0;
      c.beginPath();
      c.moveTo(side * w * 0.2, -leg);
      c.quadraticCurveTo(side * w * 0.26 + swing * h * 0.09, -leg * 0.5, fx, fy - h * 0.03);
      c.stroke();
      c.fillStyle = look.ink;
      c.beginPath();
      c.ellipse(fx + h * 0.03, fy - h * 0.025, h * 0.07, h * 0.035, 0, 0, TAU);
      c.fill();
    }
    c.translate(0, -leg - (walk ? Math.abs(Math.sin(walk)) * h * 0.025 : 0));
    // Braços
    for (const side of [-1, 1]) {
      const up = side > 0 ? Math.max(arms, hat) : arms;
      const swing = walk ? Math.sin(walk + (side > 0 ? 0 : Math.PI)) * h * 0.08 : 0;
      const hx = side * (w * 0.5 + h * mix(0.13, 0.2, up)) + swing;
      const hy = mix(-h * 0.22, -h * (hat && side > 0 ? 0.98 : 0.8), up);
      c.beginPath();
      c.moveTo(side * w * 0.48, -h * 0.4);
      c.quadraticCurveTo(side * (w * 0.5 + h * 0.15), -h * mix(0.3, 0.45, up), hx, hy);
      c.stroke();
      c.fillStyle = look.card;
      c.lineWidth = h * 0.016;
      c.beginPath();
      c.arc(hx, hy, h * 0.045, 0, TAU);
      c.fill();
      c.stroke();
      c.lineWidth = h * 0.035;
    }
    c.fillStyle = look.card;
    c.lineWidth = h * 0.02;
    c.beginPath();
    c.roundRect(-w / 2, -h * 0.8, w, h * 0.8, h * 0.06);
    c.fill();
    c.stroke();
    c.fillStyle = look.suit;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `${h * 0.12}px serif`;
    c.fillText(suit + '\uFE0E', -w * 0.36, -h * 0.71);
    c.fillText(suit + '\uFE0E', w * 0.36, -h * 0.71);
    // Rosto
    c.fillStyle = look.ink;
    for (const side of [-1, 1]) {
      const ex = side * w * 0.17;
      const ey = -h * 0.53;
      if (wink && side > 0) {
        c.lineWidth = h * 0.018;
        c.beginPath();
        c.arc(ex, ey + h * 0.02, h * 0.04, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
        continue;
      }
      if (mood === 'shock') {
        c.fillStyle = '#fff';
        c.lineWidth = h * 0.014;
        c.beginPath();
        c.arc(ex, ey, h * 0.062, 0, TAU);
        c.fill();
        c.stroke();
        c.fillStyle = look.ink;
      }
      c.beginPath();
      c.ellipse(ex, ey, h * (mood === 'shock' ? 0.02 : 0.026), h * (mood === 'shock' ? 0.02 : 0.045), 0, 0, TAU);
      c.fill();
    }
    c.lineWidth = h * 0.02;
    if (mood === 'shock') {
      c.beginPath();
      c.ellipse(0, -h * 0.36, h * 0.035, h * 0.055, 0, 0, TAU);
      c.fill();
    } else {
      // Bigode de galã e sorriso.
      c.beginPath();
      c.moveTo(0, -h * 0.435);
      c.bezierCurveTo(w * 0.1, -h * 0.48, w * 0.18, -h * 0.4, w * 0.29, -h * 0.46);
      c.bezierCurveTo(w * 0.2, -h * 0.36, w * 0.08, -h * 0.38, 0, -h * 0.41);
      c.bezierCurveTo(-w * 0.08, -h * 0.38, -w * 0.2, -h * 0.36, -w * 0.29, -h * 0.46);
      c.bezierCurveTo(-w * 0.18, -h * 0.4, -w * 0.1, -h * 0.48, 0, -h * 0.435);
      c.fill();
      c.beginPath();
      c.arc(0, -h * 0.385, h * (mood === 'happy' ? 0.085 : 0.055), 0.35, Math.PI - 0.35);
      c.stroke();
    }
    c.fillStyle = look.ink;
    c.font = display(Math.min(h * 0.15, fitIn(c, name, w * 0.86)), 800);
    c.fillText(name, 0, -h * 0.14);
    // Cartola
    const lift = hat * h * 0.2;
    c.save();
    c.translate(hat * w * 0.45, -h * 0.8 - lift);
    c.rotate(hat * 0.35);
    c.fillStyle = look.hat;
    c.beginPath();
    c.ellipse(0, 0, w * 0.44, h * 0.03, 0, 0, TAU);
    c.fill();
    c.fillRect(-w * 0.27, -h * 0.23, w * 0.54, h * 0.23);
    c.fillStyle = look.band;
    c.fillRect(-w * 0.27, -h * 0.07, w * 0.54, h * 0.045);
    c.restore();
    c.restore();
  }
  const fitIn = (pen: Pen, text: string, width: number) => {
    pen.font = display(100, 800);
    return (width / pen.measureText(text).width) * 100;
  };

  /** Entra todo pomposo e sai do jeito que dá: alçapão, gancho ou balão. */
  function gag(i: number, k: number, t: number) {
    theatre(GREY, 1);
    const name = losers[i]!.name;
    const suit = ['♠', '♥', '♣', '♦'][i % 4]!;
    const come = span(k, 0, 0.42);
    const out = span(k, 0.56, 0.95);
    const side = i % 2 ? 1 : -1;
    let x = mix(cx + side * (W / 2 + tall), cx, come);
    let y = floor + tall * 0.18;
    let tilt = 0;
    const shock = k > 0.46;
    const kind = i % 3;
    if (kind === 0) {
      const hole = tall * 0.42 * easeOut(span(k, 0.47, 0.53)) * (1 - span(k, 0.9, 1));
      c.fillStyle = '#0d0c0b';
      c.beginPath();
      c.ellipse(cx, y, hole, hole * 0.24, 0, 0, TAU);
      c.fill();
      // O desenho fica parado no ar um instante, como manda a lei do cinema.
      c.save();
      c.beginPath();
      c.rect(0, 0, W, y);
      c.ellipse(cx, y, Math.max(hole, tall), Math.max(hole * 0.24, k > 0.56 ? 0 : tall * 0.2), 0, 0, Math.PI);
      c.clip();
      y += tall * 1.6 * out * out;
    } else if (kind === 1) {
      const reach = span(k, 0.44, 0.54);
      const pull = easeInOut(out);
      const hookX = mix(W + tall, cx + tall * 0.1, easeOut(reach)) + pull * (W / 2 + tall * 1.5);
      x += pull * (W / 2 + tall * 1.5);
      tilt = pull ? 0.35 : 0;
      c.strokeStyle = '#d8d2c0';
      c.lineWidth = tall * 0.045;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(W * 2.2, y - tall * 0.62);
      c.lineTo(hookX, y - tall * 0.62);
      c.arc(hookX, y - tall * 0.45, tall * 0.17, -Math.PI / 2, Math.PI * 0.6, true);
      c.stroke();
      c.save();
    } else {
      const rise = out * out;
      const bx = x + Math.sin(k * 14) * tall * 0.05;
      const by = y - tall * 1.75 - rise * H;
      const size = tall * 0.27 * easeOut(span(k, 0.4, 0.52));
      y -= rise * H;
      tilt = Math.sin(k * 16) * 0.12 * (out > 0 ? 1 : 0);
      if (size) {
        c.strokeStyle = '#e8e3d4';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(bx, by + size);
        c.lineTo(x, y - tall * 0.95);
        c.stroke();
        c.fillStyle = '#b9b4a6';
        c.beginPath();
        c.ellipse(bx, by, size, size * 1.15, 0, 0, TAU);
        c.fill();
        c.fillStyle = '#efeadd';
        c.beginPath();
        c.ellipse(bx - size * 0.35, by - size * 0.45, size * 0.16, size * 0.28, 0.5, 0, TAU);
        c.fill();
      }
      c.save();
    }
    actor(GREY, x, y, tall, name, suit, come < 1 ? t * 13 : 0, shock ? 'shock' : 'proud', { arms: shock ? 1 : 0, tilt });
    c.restore();
    if (kind === 0 && out > 0.5) {
      c.fillStyle = '#e8e3d4';
      for (let p = 0; p < 7; p++) {
        c.globalAlpha = 0.7 * (1 - span(out, 0.5, 1));
        c.beginPath();
        c.arc(cx + (p - 3) * tall * 0.14, floor + tall * 0.12 - span(out, 0.5, 1) * tall * 0.25, tall * 0.08, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }
  }

  function finaleStage(t: number, look: Look) {
    theatre(look, easeInOut(span(t, T.stage, T.stage + 0.9)));
    const walk = span(t, T.stage + 0.5, T.color - 0.3);
    const x = mix(-tall, cx, walk);
    const h = tall * 1.12;
    const bow = easeInOut(span(t, T.color - 0.3, T.color + 0.1));
    const dance = t > T.color + 0.9 && t < T.iris - 1;
    const hop = dance ? Math.abs(Math.sin((t - T.color) * 6.5)) * tall * 0.13 : 0;
    actor(look, x, floor + tall * 0.18 - hop, h, champion, '♥', walk > 0 && walk < 1 ? t * 11 : 0, t > T.color ? 'happy' : 'proud', {
      hat: bow,
      arms: dance ? 0.6 + 0.4 * Math.sin((t - T.color) * 6.5) : 0,
      tilt: dance ? Math.sin((t - T.color) * 6.5) * 0.12 : 0,
      wink: t > T.iris - 0.7,
    });
    if (t < T.color) return;
    const age = t - T.color;
    // Confete e serpentina.
    for (let i = 0; i < 130; i++) {
      const fall = age * (H * (0.16 + noise(i) * 0.16)) - noise(i + 40) * H * 0.9;
      if (fall < 0) continue;
      c.save();
      c.translate(noise(i + 80) * W + Math.sin(t * 2 + i) * 18, fall % (H * 1.05));
      c.rotate(t * (noise(i) - 0.5) * 9);
      c.scale(1, Math.cos(t * 5 + i));
      c.fillStyle = look.party[i % look.party.length]!;
      c.fillRect(-5, -3.5, 10, 7);
      c.restore();
    }
    const px = fit(champion, W * 0.72, H * 0.1, 850);
    const k = span(t, T.color + 0.35, T.color + 1.1);
    if (!k) return;
    const y = Math.max(H * 0.2, floor - tall * 1.95);
    c.save();
    c.translate(cx, y);
    c.scale(mix(0.2, 1, spring(k)), mix(0.2, 1, spring(k)));
    c.rotate(-0.04);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = display(px, 850);
    c.lineJoin = 'round';
    c.lineWidth = px * 0.2;
    c.strokeStyle = look.ink;
    c.strokeText(champion, 0, 0);
    c.fillStyle = look.trim;
    c.fillText(champion, 0, 0);
    const small = clamp(px * 0.36, 20, 34);
    c.font = display(small, 700);
    c.lineWidth = small * 0.25;
    c.strokeText('venceu a partida', 0, px * 0.5 + small * 0.65);
    c.fillStyle = look.card;
    c.fillText('venceu a partida', 0, px * 0.5 + small * 0.65);
    c.restore();
  }

  function leader(t: number) {
    c.fillStyle = '#a9a598';
    c.fillRect(0, 0, W, H);
    const u = (t / T.title) * 3;
    const r = Math.min(W, H) * 0.38;
    c.fillStyle = 'rgba(20,18,15,.28)';
    c.beginPath();
    c.moveTo(cx, H / 2);
    c.arc(cx, H / 2, far, -Math.PI / 2, -Math.PI / 2 + (u % 1) * TAU);
    c.fill();
    c.strokeStyle = '#1b1916';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, H / 2, r, 0, TAU);
    c.moveTo(cx + r * 0.86, H / 2);
    c.arc(cx, H / 2, r * 0.86, 0, TAU);
    c.moveTo(0, H / 2);
    c.lineTo(W, H / 2);
    c.moveTo(cx, 0);
    c.lineTo(cx, H);
    c.stroke();
    c.fillStyle = '#1b1916';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = display(r * 1.15, 800);
    c.fillText(String(3 - Math.min(2, Math.floor(u))), cx, H / 2 + r * 0.06);
  }

  /** Riscos, poeira e luz tremida do projetor. */
  function wear(frame: number, amount: number) {
    c.globalAlpha = 0.1 * noise(frame) * amount;
    c.fillStyle = noise(frame + 1) > 0.5 ? '#fff' : '#000';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#fff';
    c.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      if (noise(frame * 3 + i) < 0.5) continue;
      c.globalAlpha = 0.3 * amount;
      const x = noise(Math.floor(frame / 9) + i * 7) * W + noise(frame + i) * 3;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 2, H);
      c.stroke();
    }
    for (let i = 0; i < 9; i++) {
      c.globalAlpha = 0.5 * amount;
      c.fillStyle = i % 2 ? '#fff' : '#000';
      c.beginPath();
      c.ellipse(noise(frame * 11 + i) * W, noise(frame * 13 + i) * H, 1 + noise(frame + i) * 2.5, 1, noise(i) * 3, 0, TAU);
      c.fill();
    }
    const edge = c.createRadialGradient(cx, H / 2, Math.min(W, H) * 0.35, cx, H / 2, far * 0.56);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,.72)');
    c.globalAlpha = mix(0.35, 1, amount);
    c.fillStyle = edge;
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
  }

  function draw(time: number) {
    // Poucos quadros por segundo, até a cor chegar.
    const t = time < T.color ? Math.floor(time * 16) / 16 : time;
    const frame = Math.floor(time * 16);
    const old = 1 - span(time, T.color, T.color + 0.9);
    begin();
    close(time, T.end);
    c.save();
    c.translate((noise(frame) - 0.5) * 2.4 * old, (noise(frame + 5) - 0.5) * 3.4 * old);
    if (t < T.title) leader(t);
    else if (t < T.gags) {
      board([['Pontinho', 76], ['uma tragédia', 36], [rounds === 1 ? 'em uma rodada' : `em ${rounds} rodadas`, 36]]);
    } else if (t < T.then) {
      const at = (t - T.gags) / each;
      const i = Math.min(losers.length - 1, Math.floor(at));
      gag(i, at - i, t);
    } else if (t < T.stage) board([['Mas eis que', 46], ['surge alguém…', 46]]);
    else if (t < T.fim) {
      finaleStage(t, GREY);
      const k = easeOut(span(t, T.color, T.color + 1));
      if (k) {
        // A cor sai da cartola.
        c.save();
        c.beginPath();
        c.arc(cx + tall * 0.3, floor - tall, far * 1.05 * k, 0, TAU);
        c.clip();
        finaleStage(t, COLOR);
        c.restore();
      }
      const shut = easeInOut(span(t, T.iris - 0.9, T.iris)) - 0.0;
      const last = span(t, T.iris + 0.35, T.fim - 0.1);
      if (shut) {
        const r = mix(far * 0.62, tall * 0.42, shut) * (1 - easeInOut(last));
        c.fillStyle = '#12110f';
        c.beginPath();
        c.rect(-20, -20, W + 40, H + 40);
        c.arc(cx, floor - tall * 0.66, Math.max(0, r), 0, TAU, true);
        c.fill();
      }
    } else {
      c.fillStyle = '#12110f';
      c.fillRect(0, 0, W, H);
      write('Fim', H / 2, 110);
    }
    c.restore();
    wear(frame, t >= T.fim ? 1 : old);
  }

  function sound(audio: AudioContext) {
    const { tone, wind, key, stop } = synth(audio);
    const piano = (at: number, n: number, gain = 0.16, dur = 0.32) => {
      tone(at, key(n), gain, dur, 'triangle');
      tone(at, key(n) * 2.01, gain * 0.35, dur * 0.5);
      tone(at, key(n) * 1.008, gain * 0.4, dur, 'square');
    };
    for (let i = 0; i < T.color * 16; i++) wind(i / 16, 0.025, 0.05, 2600, 1800);
    for (let i = 0; i < 3; i++) tone((i * T.title) / 3, 880, 0.22, 0.12);
    // Ragtime: baixo marchando, melodia sempre fora do tempo.
    const beat = 0.24;
    const bars = [[0, 4, 7], [0, 4, 7], [5, 9, 12], [0, 4, 7], [2, 6, 9], [7, 11, 14], [0, 4, 7], [7, 11, 14]];
    const tune = [12, 16, 19, 16, 24, 19, 16, 19, 21, 17, 21, 24, 19, 16, 12, 16, 14, 18, 21, 18, 19, 23, 26, 23, 24, 19, 16, 19, 23, 21, 19, 17];
    const rag = (from: number, to: number, gain: number) => {
      for (let i = 0; from + i * beat < to; i++) {
        const at = from + i * beat;
        const bar = bars[Math.floor(i / 4) % bars.length]!;
        if (i % 2) bar.forEach((n) => piano(at, n - 12, 0.07 * gain, 0.16));
        else piano(at, bar[i % 4 ? 2 : 0]! - 24, 0.2 * gain, 0.24);
        piano(at + (i % 4 === 1 ? beat / 2 : 0), tune[i % tune.length]!, 0.15 * gain, 0.24);
        if (i % 3 === 0) piano(at + beat / 2, tune[(i + 2) % tune.length]!, 0.12 * gain, 0.18);
      }
    };
    rag(T.title + 0.1, T.then - 0.1, 1);
    losers.forEach((_, i) => {
      const at = T.gags + (i + 0.5) * each;
      tone(at, 1250, 0.16, each * 0.4, 'sine', i % 3 === 2 ? 2300 : 260, 0.03);
      if (i % 3 !== 2) {
        tone(at + each * 0.4, 110, 0.5, 0.25, 'sine', 45);
        wind(at + each * 0.4, 0.2, 0.35, 5000, 2500);
      }
    });
    // Rufar e prato.
    for (let i = 0; i < 70; i++) wind(T.then + 0.2 + (i * (T.color - T.then - 0.3)) / 70, 0.05, 0.05 + i * 0.004, 1900, 1200);
    wind(T.color, 1.8, 0.5, 8000, 3000);
    tone(T.color, 100, 0.8, 0.8, 'sine', 42);
    rag(T.color + 0.1, T.iris - 0.4, 1.25);
    for (let i = 0; i < 90; i++) wind(T.color + 0.4 + noise(i) * 3.6, 0.03, 0.13, 1500 + noise(i + 2) * 1500, 1000);
    tone(T.iris + 0.1, 1700, 0.2, 0.15, 'sine', 2400);
    [0, 4, 7, 12].forEach((n) => piano(T.fim, n - 12, 0.2, 0.25));
    [0, 4, 7, 12].forEach((n) => piano(T.fim + 0.45, n, 0.2, 1));
    return stop;
  }

  return { end: T.end, draw, sound };
};
