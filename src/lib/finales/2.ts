import { GOLD, TAU, clamp, createStage, display, easeInOut, easeOut, glow, mix, noise, span, sprite, synth, textPoints, type MakeFinale } from './kit';

/** Noite no pampa: o céu gira, e as estrelas escrevem o nome de quem venceu. */
const T = { rounds: 1.4, spin: 5.8, gather: 8, name: 10.8, leave: 16.4, end: 17.6 };

export const sky: MakeFinale = (canvas, party) => {
  const { c, W, H, cx, far, champion, losers, rounds, fit, light, caption, begin, close, vertical } = createStage(canvas, party);
  const cy = H * 0.38;
  const ground = H * 0.84;
  const lights = { gold: glow(GOLD), white: glow('#ffffff'), blue: glow('#9fc4ff'), fire: glow('#ff8a3c') };
  const tint = [lights.white, lights.blue, lights.gold];

  const stars = Array.from({ length: 460 }, (_, i) => ({
    r: Math.sqrt(noise(i)) * far * 0.72 + 12,
    a: noise(i + 500) * TAU,
    size: 1 + noise(i + 900) ** 3 * 2.4,
    img: tint[Math.floor(noise(i + 77) * 3)]!,
    color: ['#ffffff', '#bcd4ff', '#ffe7b0'][Math.floor(noise(i + 77) * 3)]!,
  }));
  // Via Láctea: desenhada uma vez, só gira.
  const milky = sprite(far * 1.5, far * 1.5, 0.4, (g) => {
    const soft = [glow('#6f7fd6'), glow('#b58bd0'), glow('#dfe6ff')];
    for (let i = 0; i < 420; i++) {
      const along = (noise(i + 3) - 0.5) * far * 1.5;
      const off = (noise(i + 13) + noise(i + 23) + noise(i + 33) - 1.5) * far * 0.22;
      const size = far * (0.05 + noise(i + 43) * 0.16);
      g.globalAlpha = 0.07;
      g.drawImage(soft[i % 3]!, far * 0.75 + along - size / 2, far * 0.75 + off + along * 0.25 - size / 2, size, size);
    }
    g.fillStyle = '#fff';
    for (let i = 0; i < 1500; i++) {
      const along = (noise(i + 103) - 0.5) * far * 1.5;
      const off = (noise(i + 113) + noise(i + 123) + noise(i + 133) - 1.5) * far * 0.24;
      g.globalAlpha = 0.25 + noise(i) * 0.5;
      g.fillRect(far * 0.75 + along, far * 0.75 + off + along * 0.25, 1.6, 1.6);
    }
  });

  const px = fit(champion, W * 0.86, 170, 800);
  const points = textPoints(champion, px, 620);
  const people = clamp(losers.length + 1, 2, 9);

  const spin = (t: number) => t * 0.02 + 4.6 * easeInOut(span(t, T.spin, T.gather + 1.4));
  const trail = (t: number) => 1.25 * Math.sin(Math.PI * span(t, T.spin, T.gather + 1.2)) ** 1.5;

  function hills(color: string, base: number, height: number, seed: number) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) {
      const u = (x - cx) / 420;
      c.lineTo(x, base - height * (0.5 + 0.35 * Math.sin(u * 1.7 + seed) + 0.15 * Math.sin(u * 4.1 + seed * 2)));
    }
    c.lineTo(W, H);
    c.fill();
  }

  /** Estrela cadente com o nome de quem saiu, ou só uma rodada que passou. */
  function meteor(age: number, x: number, y: number, size: number, name = '') {
    if (age < 0 || age > 1.5) return;
    const k = easeOut(span(age, 0, 0.8));
    const reach = size * 210;
    const hx = x - reach * k;
    const hy = y + reach * 0.5 * k;
    const alpha = 1 - span(age, 0.45, name ? 1.5 : 0.9);
    const tail = c.createLinearGradient(hx, hy, hx + reach * 0.7 * k + 1, hy - reach * 0.35 * k);
    tail.addColorStop(0, '#fff');
    tail.addColorStop(1, 'rgba(160,190,255,0)');
    c.globalAlpha = alpha;
    c.strokeStyle = tail;
    c.lineWidth = 2.2 * size;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(hx + reach * 0.7 * k, hy - reach * 0.35 * k);
    c.stroke();
    light(lights.white, hx, hy, 30 * size, alpha);
    if (!name) return;
    c.globalAlpha = alpha;
    c.fillStyle = '#dfe8ff';
    c.font = display(20, 600);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, clamp(hx, 70, W - 70), hy + 24);
  }

  function camp(t: number) {
    const x0 = cx;
    const y0 = ground + H * 0.05;
    const u = clamp(H * 0.026, 15, 26);
    const cheer = span(t, T.name - 0.2, T.name + 0.3);
    c.globalCompositeOperation = 'lighter';
    light(lights.fire, x0, y0, u * (17 + Math.sin(t * 9) + Math.sin(t * 23) * 0.6), 0.55);
    for (let i = 0; i < 22; i++) {
      const k = (t * (0.25 + noise(i) * 0.2) + noise(i + 9)) % 1;
      light(lights.fire, x0 + Math.sin(k * 7 + i) * u * 0.9, y0 - k * u * 11, 7 * (1 - k) + 2, (1 - k) * (0.7 + 0.3 * cheer));
    }
    c.globalCompositeOperation = 'source-over';
    for (const [color, size, seed] of [['#e5502a', 1, 0], ['#ffa62e', 0.68, 2], ['#fff0b0', 0.36, 5]] as const) {
      c.fillStyle = color;
      c.globalAlpha = 1;
      const h = u * 2.1 * size * (1 + 0.14 * Math.sin(t * 11 + seed) + 0.1 * Math.sin(t * 19 + seed));
      const lean = Math.sin(t * 7 + seed) * u * 0.2;
      c.beginPath();
      c.moveTo(x0 - u * 0.62 * size, y0);
      c.bezierCurveTo(x0 - u * 0.9 * size, y0 - h * 0.5, x0 - u * 0.1 + lean, y0 - h * 0.5, x0 + lean, y0 - h);
      c.bezierCurveTo(x0 + u * 0.2 + lean, y0 - h * 0.5, x0 + u * 0.9 * size, y0 - h * 0.45, x0 + u * 0.62 * size, y0);
      c.fill();
    }
    // A família em volta do fogo; no nome, todos levantam os braços.
    for (let i = 0; i < people; i++) {
      const side = i % 2 ? 1 : -1;
      const x = x0 + side * u * (2.1 + Math.floor(i / 2) * 1.75);
      const jump = cheer * Math.abs(Math.sin((t - T.name) * 5 + i * 1.3)) * u * 0.55 * (1 - span(t, T.leave - 1.5, T.leave));
      const tall = mix(1.15, 1.9, easeOut(cheer));
      const y = y0 + u * 0.35 - jump;
      c.fillStyle = '#05070f';
      c.strokeStyle = '#05070f';
      c.lineCap = 'round';
      c.beginPath();
      c.roundRect(x - u * 0.42, y - u * tall, u * 0.84, u * tall, u * 0.36);
      c.fill();
      c.beginPath();
      c.arc(x, y - u * (tall + 0.32), u * 0.36, 0, TAU);
      c.fill();
      if (cheer) {
        c.lineWidth = u * 0.22;
        c.beginPath();
        for (const arm of [-1, 1]) {
          c.moveTo(x + arm * u * 0.3, y - u * (tall - 0.3));
          c.lineTo(x + arm * u * (0.5 + 0.35 * cheer), y - u * (tall - 0.3 + 1.15 * cheer));
        }
        c.stroke();
      }
      // Luz do fogo na beirada de cada um.
      c.strokeStyle = '#ff9a4a';
      c.globalAlpha = 0.65;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(x, y - u * (tall + 0.32), u * 0.34, side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35, side > 0 ? Math.PI * 1.35 : Math.PI * 0.35);
      c.stroke();
      c.globalAlpha = 1;
    }
  }

  function draw(t: number) {
    begin();
    close(t, T.end);
    c.fillStyle = vertical([[0, '#050818'], [0.5, '#0e1740'], [0.78, '#2c2a63'], [0.86, '#7a4a6a']]);
    c.fillRect(0, 0, W, H);

    const turn = spin(t);
    c.globalCompositeOperation = 'lighter';
    c.save();
    c.translate(cx, cy);
    c.rotate(turn);
    c.globalAlpha = 0.9 * span(t, 0, 1.5) * (1 - 0.55 * span(t, T.gather, T.name));
    c.drawImage(milky, -far * 0.75, -far * 0.75, far * 1.5, far * 1.5);
    c.restore();

    const streak = trail(t);
    c.lineCap = 'round';
    for (const [i, s] of stars.entries()) {
      const a = s.a + turn;
      const shimmer = 0.65 + 0.35 * Math.sin(t * (1.5 + noise(i) * 3) + i);
      if (streak > 0.01 && i < 260) {
        c.globalAlpha = 0.6;
        c.strokeStyle = s.color;
        c.lineWidth = s.size * 0.9;
        c.beginPath();
        c.arc(cx, cy, s.r, a - streak * (0.6 + noise(i + 5) * 0.5), a);
        c.stroke();
      }
      const x = cx + Math.cos(a) * s.r;
      const y = cy + Math.sin(a) * s.r;
      if (s.size > 1.9) light(s.img, x, y, s.size * 8, shimmer);
      else {
        c.globalAlpha = shimmer;
        c.fillStyle = s.color;
        c.fillRect(x, y, s.size, s.size);
      }
    }

    const shown = Math.min(rounds, 26);
    const pace = (T.spin - T.rounds) / shown;
    for (let i = 0; i < shown; i++) {
      meteor(t - T.rounds - i * pace, W * (0.25 + noise(i + 61) * 0.85), H * (0.04 + noise(i + 71) * 0.4), 0.45 + noise(i) * 0.35);
    }
    losers.forEach((l, i) => {
      const at = T.rounds + 0.5 + (i / losers.length) * (T.spin - T.rounds);
      meteor(t - at, W * (0.6 + 0.3 * noise(i + 5)), H * (0.12 + 0.34 * ((i * 0.38) % 1)), 1, l.name);
    });

    // As estrelas descem em redemoinho e formam o nome.
    if (t > T.gather) {
      const fade = 1 - span(t, T.leave, T.end - 0.4);
      points.forEach(([dx, dy], i) => {
        const s = stars[i % stars.length]!;
        const k = easeInOut(span(t, T.gather + noise(i) * 1.1, T.gather + 1.6 + noise(i) * 1.1));
        const a1 = Math.atan2(dy, dx);
        const start = s.a + turn;
        const a = mix(a1 + ((((start - a1) % TAU) + TAU) % TAU) + TAU * 0.5, a1, k);
        const r = mix(s.r, Math.hypot(dx, dy), k);
        const beat = 0.75 + 0.25 * Math.sin(t * 4 + i * 2.4);
        const size = mix(4, clamp(px * 0.13, 4, 15), k) * (0.7 + noise(i + 8) * 0.6);
        light(i % 3 ? lights.gold : lights.white, cx + Math.cos(a) * r, cy + Math.sin(a) * r, size, k * beat * fade);
      });
      const lit = span(t, T.name - 0.3, T.name + 0.3) * fade;
      light(lights.gold, cx, cy, far * 0.9 * easeOut(span(t, T.name - 0.1, T.name + 0.5)), lit * (0.35 - 0.2 * span(t, T.name + 0.3, T.name + 2)));
      c.font = display(px, 800);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = lit * 0.8;
      c.fillStyle = '#ffe3a0';
      c.fillText(champion, cx, cy);
      // Chuva de estrelas depois do nome.
      for (let i = 0; i < 26; i++) {
        meteor(t - T.name - 0.2 - i * 0.19, W * (0.1 + noise(i + 161) * 1.2), H * (noise(i + 171) * 0.5 - 0.05), 0.6 + noise(i) * 0.8);
      }
    }
    c.globalCompositeOperation = 'source-over';
    caption(cy + px * 0.62 + 30, span(t, T.name + 0.8, T.name + 1.5) * (1 - span(t, T.leave, T.leave + 0.7)));

    c.globalAlpha = 1;
    hills('#171a3c', ground + 4, H * 0.07, 1);
    hills('#0a0d22', ground + H * 0.05, H * 0.06, 4);
    camp(t);
  }

  function sound(audio: AudioContext) {
    const { tone, wind, key, chord, stop } = synth(audio);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) tone(i * 0.7 + j * 0.06, 4300 + (i % 2) * 250, 0.018, 0.04);
    for (let i = 0; i < 70; i++) wind(noise(i) * T.end, 0.04, 0.12 * noise(i + 4), 1800, 900);
    chord(0.2, [-24, -12, -5], 0.12, 9, 'sine', 2.5);
    const shown = Math.min(rounds, 26);
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    for (let i = 0; i < shown; i++) {
      const at = T.rounds + (i * (T.spin - T.rounds)) / shown;
      tone(at, key(12 + scale[Math.floor((i / shown) * 10)]!), 0.13, 1.5);
      wind(at, 0.5, 0.05, 6000, 2500);
    }
    wind(T.spin, T.name - T.spin, 0.4, 200, 4200, true);
    for (let i = 0; i < 44; i++) tone(T.gather + i * 0.06, key(scale[i % 10]! + 12 * Math.floor(i / 15)), 0.09, 1);
    tone(T.name, 110, 0.8, 1.6, 'sine', 40);
    chord(T.name, [-24, -12, -5, 0, 4, 7, 14], 0.11, 6.2, 'triangle', 0.12);
    chord(T.name + 2.6, [-7, 0, 5, 9, 17], 0.08, 3.4);
    chord(T.name + 4.2, [-12, 0, 4, 7, 12, 19], 0.09, 3.2);
    [12, 16, 19, 24, 23, 19, 21, 24, 28].forEach((n, i) => tone(T.name + 0.7 + i * 0.36, key(n), 0.2, 1.8, 'triangle'));
    for (let i = 0; i < 26; i++) tone(T.name + 0.2 + i * 0.19, key(24 + scale[Math.floor(noise(i) * 10)]!), 0.05, 1.2);
    return stop;
  }

  return { end: T.end, draw, sound };
};
