import { GOLD, TAU, clamp, createStage, display, easeInOut, easeOut, glow, mix, noise, span, spring, sprite, synth, type MakeFinale } from './kit';

/** Lanternas sobem do lago, uma por jogador e depois centenas, até virarem um dragão em volta do nome. */
const T = { names: 1.2, many: 4.6, gather: 7.6, dragon: 9.6, name: 11.2, leave: 18, end: 19.4 };
const SCALES = 84;

export const lanterns: MakeFinale = (canvas, party) => {
  const { c, W, H, dpr, cx, far, champion, losers, fit, light, caption, begin, close, vertical } = createStage(canvas, party);
  const shore = H * 0.8;
  const lights = { gold: glow(GOLD), fire: glow('#ff7a2e'), red: glow('#ff4326'), moon: glow('#dfe9ff') };

  const lw = 60;
  const lh = 78;
  const paper = sprite(lw, lh, dpr, (g) => {
    const fill = g.createRadialGradient(lw / 2, lh * 0.78, 2, lw / 2, lh * 0.6, lh * 0.7);
    fill.addColorStop(0, '#fff3c0');
    fill.addColorStop(0.4, '#ffb347');
    fill.addColorStop(1, '#d9481f');
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(lw * 0.24, lh * 0.94);
    g.bezierCurveTo(-lw * 0.06, lh * 0.5, lw * 0.06, lh * 0.05, lw * 0.34, lh * 0.04);
    g.lineTo(lw * 0.66, lh * 0.04);
    g.bezierCurveTo(lw * 0.94, lh * 0.05, lw * 1.06, lh * 0.5, lw * 0.76, lh * 0.94);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(120,30,10,.35)';
    g.lineWidth = 1.2;
    for (const x of [0.3, 0.5, 0.7]) {
      g.beginPath();
      g.moveTo(lw * mix(0.5, x, 0.7), lh * 0.05);
      g.quadraticCurveTo(lw * mix(0.5, x, 1.7), lh * 0.45, lw * x, lh * 0.94);
      g.stroke();
    }
    g.fillStyle = '#7c1d12';
    g.fillRect(lw * 0.23, lh * 0.92, lw * 0.54, lh * 0.05);
  });

  const count = 190;
  const swarm = Array.from({ length: count }, (_, i) => ({
    x: noise(i + 20) * W * 1.1 - W * 0.05,
    at: T.many + noise(i + 40) * 3.2,
    speed: H * (0.07 + noise(i + 60) * 0.08),
    size: 0.16 + noise(i + 80) ** 2 * 0.42,
  }));

  const big = Math.min(W * 0.66, H * 0.44);
  const homeY = H * 0.41;
  const px = fit(champion, big * 0.84, big * 0.3, 800);

  /** O corpo inteiro percorre a mesma linha, cada parte um pouco depois. */
  const path = (p: number): [number, number] => [
    cx + Math.sin(p) * Math.min(W * 0.41, H * 0.5) * (1 + 0.05 * Math.sin(p * 5)),
    homeY - Math.cos(p) * H * 0.255 * (1 + 0.13 * Math.sin(p * 4)),
  ];
  const head = (t: number) => 2.3 + (t - T.gather) * 1.05;
  const gapOf = Math.min(0.047, 0.047 * (700 / Math.max(700, W)) ** 0.5);
  const segment = (i: number, t: number) => path(head(t) - i * gapOf);
  const thick = (i: number) => {
    const u = i / SCALES;
    return clamp(Math.min(W, H) * 0.058, 20, 44) * (u < 0.12 ? mix(0.75, 1, u / 0.12) : 1 - ((u - 0.12) / 0.88) ** 1.6 * 0.86);
  };

  const mountains = (base: number, height: number, seed: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, shore);
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const ridge = Math.abs(Math.sin(u * 5 + seed)) * 0.6 + Math.abs(Math.sin(u * 11 + seed * 3)) * 0.28 + noise(i + seed) * 0.08;
      c.lineTo(u * W, base - height * ridge);
    }
    c.lineTo(W, shore);
    c.fill();
  };

  function lantern(x: number, y: number, size: number, alpha: number, reflect = true) {
    if (y < -90 || alpha <= 0) return;
    const w = lw * size;
    const h = lh * size;
    c.globalCompositeOperation = 'lighter';
    light(lights.fire, x, y, h * 2.6, 0.42 * alpha);
    if (reflect) {
      const depth = (shore - y) * 0.3;
      c.globalAlpha = 0.2 * alpha * clamp(1 - depth / (H - shore));
      c.drawImage(lights.fire, x - w * 0.5, shore + depth, w, h * 2.4);
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(paper, x - w / 2, y - h / 2, w, h);
  }

  /** Barriga clara que some enquanto o corpo se torce. */
  const mixed = (k: number) => `rgb(${[[236, 255], [74, 224], [37, 138]].map(([a, b]) => Math.round(mix(a!, b!, k))).join()})`;

  function drawSegment(i: number, t: number, alpha: number) {
    const [x, y] = segment(i, t);
    const [nx, ny] = segment(i - 0.5, t);
    const a = Math.atan2(ny - y, nx - x);
    const r = thick(i);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.globalAlpha = alpha;
    // Na vertical, o corpo se torce aos poucos para a crista seguir para cima.
    const twist = clamp(Math.cos(a) * 2.2, -1, 1);
    const up = -(twist || 1);
    // Crista de fogo.
    c.fillStyle = i % 2 ? '#ffd35c' : '#ff8b2b';
    c.beginPath();
    c.moveTo(r * 0.5, up * r * 0.7);
    c.quadraticCurveTo(-r * 0.3, up * r * 1.5, -r * 1.1, up * r * (1.6 + 0.2 * Math.sin(t * 8 + i)));
    c.lineTo(-r * 0.6, up * r * 0.6);
    c.fill();
    const shade = (up < 0 ? -1 : 1) * Math.max(0.35, Math.abs(up)) * r;
    const fill = c.createLinearGradient(0, shade, 0, -shade);
    fill.addColorStop(0, '#b3121c');
    fill.addColorStop(0.5, '#ec4a25');
    fill.addColorStop(1, mixed(Math.abs(twist)));
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(0, 0, r * 0.95, r, 0, 0, TAU);
    c.fill();
    c.strokeStyle = '#ffd873';
    c.lineWidth = Math.max(1, r * 0.08);
    c.beginPath();
    c.arc(-r * 0.15, 0, r * 0.72, -1.1, 1.1);
    c.stroke();
    // Patas.
    if (i === 16 || i === 17 || i === 46 || i === 47) {
      const kick = Math.sin(t * 3 + i * 2) * 0.4;
      c.strokeStyle = '#d5331f';
      c.lineCap = 'round';
      c.lineWidth = r * 0.42;
      c.beginPath();
      c.moveTo(0, -up * r * 0.7);
      c.lineTo(r * (0.9 + kick), -up * r * 1.6);
      c.stroke();
      c.strokeStyle = '#ffe08a';
      c.lineWidth = r * 0.16;
      c.beginPath();
      for (const d of [-0.4, 0, 0.4]) {
        c.moveTo(r * (0.9 + kick), -up * r * 1.6);
        c.lineTo(r * (1.5 + kick), -up * r * (1.75 + d));
      }
      c.stroke();
    }
    c.restore();
  }

  function drawHead(t: number, alpha: number) {
    const [x, y] = segment(0, t);
    const [nx, ny] = segment(-0.5, t);
    const a = Math.atan2(ny - y, nx - x);
    const r = thick(10) * 1.22;
    const turned = Math.cos(a) * 3;
    const flip = Math.sign(turned || 1) * clamp(Math.abs(turned), 0.3, 1);
    const jaw = 0.14 + 0.14 * Math.sin(t * 3.4);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(1, flip);
    c.globalAlpha = alpha;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // Juba
    for (let i = 0; i < 9; i++) {
      const b = Math.PI * (0.62 + (i / 8) * 0.8);
      const long = r * (2 + 0.3 * Math.sin(t * 6 + i));
      c.fillStyle = i % 2 ? '#ffcf4f' : '#ff7a24';
      c.beginPath();
      c.moveTo(Math.cos(b - 0.28) * r * 0.8, Math.sin(b - 0.28) * r * 0.8);
      c.quadraticCurveTo(Math.cos(b) * long * 0.7, Math.sin(b) * long * 0.6, Math.cos(b + 0.1) * long, Math.sin(b + 0.1) * long);
      c.quadraticCurveTo(Math.cos(b + 0.2) * long * 0.5, Math.sin(b + 0.2) * long * 0.6, Math.cos(b + 0.3) * r * 0.8, Math.sin(b + 0.3) * r * 0.8);
      c.fill();
    }
    // Galhadas
    c.strokeStyle = '#ffe9a8';
    c.lineWidth = r * 0.2;
    for (const d of [0, 0.38]) {
      c.beginPath();
      c.moveTo(-r * (0.1 + d), -r * 0.75);
      c.quadraticCurveTo(-r * (0.5 + d), -r * 1.7, -r * (1.5 + d), -r * 2);
      c.moveTo(-r * (0.62 + d), -r * 1.5);
      c.lineTo(-r * (0.55 + d), -r * 2.15);
      c.stroke();
    }
    // Mandíbula, crânio e focinho
    c.save();
    c.rotate(jaw);
    c.fillStyle = '#b3121c';
    c.beginPath();
    c.moveTo(-r * 0.4, r * 0.2);
    c.quadraticCurveTo(r * 0.8, r * 1.1, r * 1.9, r * 0.5);
    c.lineTo(r * 1.8, r * 0.3);
    c.lineTo(0, r * 0.1);
    c.fill();
    c.restore();
    c.fillStyle = '#fff6da';
    for (const d of [1.05, 1.4, 1.75]) {
      c.beginPath();
      c.moveTo(r * (d - 0.1), r * 0.2);
      c.lineTo(r * (d + 0.1), r * 0.2);
      c.lineTo(r * d, r * 0.5);
      c.fill();
    }
    c.fillStyle = '#e43a22';
    c.beginPath();
    c.moveTo(-r * 0.9, r * 0.5);
    c.bezierCurveTo(-r * 1.2, -r * 0.9, r * 0.1, -r * 1.25, r * 0.75, -r * 0.5);
    c.quadraticCurveTo(r * 1.5, -r * 0.4, r * 1.8, -r * 0.55);
    c.quadraticCurveTo(r * 2.35, -r * 0.3, r * 2.05, r * 0.22);
    c.lineTo(r * 0.3, r * 0.3);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd35c';
    c.beginPath();
    c.ellipse(r * 1.95, -r * 0.3, r * 0.2, r * 0.15, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(-r * 0.1, -r * 0.72);
    c.quadraticCurveTo(r * 0.4, -r * 1, r * 0.95, -r * 0.5);
    c.quadraticCurveTo(r * 0.4, -r * 0.72, -r * 0.1, -r * 0.5);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(r * 0.45, -r * 0.33, r * 0.28, r * 0.24, 0.15, 0, TAU);
    c.fill();
    c.fillStyle = '#14100c';
    c.beginPath();
    c.arc(r * 0.53, -r * 0.32, r * 0.13, 0, TAU);
    c.fill();
    // Bigodes
    c.strokeStyle = '#ffe08a';
    c.lineWidth = r * 0.1;
    for (const d of [-0.1, 0.12]) {
      c.beginPath();
      c.moveTo(r * 1.9, r * d);
      c.bezierCurveTo(r * 2.5, r * (1 + d), r * 0.9, r * (1.6 + d + 0.3 * Math.sin(t * 4)), -r * 0.6, r * (1.9 + d * 4 + 0.4 * Math.sin(t * 4 + 1)));
      c.stroke();
    }
    c.restore();
    c.globalCompositeOperation = 'lighter';
    light(lights.fire, x, y, r * 7, 0.4 * alpha);
    c.globalCompositeOperation = 'source-over';
  }

  function dragon(t: number) {
    const fade = 1 - span(t, T.leave, T.end - 0.4);
    if (t < T.dragon - 0.6 || !fade) return;
    for (let i = SCALES; i >= 1; i--) {
      const k = span(t, T.dragon - 0.5 + i * 0.008, T.dragon + 0.2 + i * 0.008);
      if (k) drawSegment(i, t, k * fade);
    }
    drawHead(t, span(t, T.dragon - 0.4, T.dragon + 0.2) * fade);
  }

  function crest(t: number) {
    const k = easeInOut(span(t, T.gather + 0.6, T.name));
    if (!k) return;
    const y = mix(H + big, homeY, k) + Math.sin(t * 1.3) * 5;
    const fade = 1 - span(t, T.leave, T.end - 0.4);
    const lit = span(t, T.name - 0.5, T.name + 0.4);
    const pulse = 1 + 0.04 * Math.sin(t * 5);
    c.globalCompositeOperation = 'lighter';
    light(lights.red, cx, y, big * 2.5 * pulse, 0.55 * fade);
    light(lights.gold, cx, y, big * 3.4 * easeOut(lit), 0.35 * lit * fade);
    c.globalCompositeOperation = 'source-over';
    c.save();
    c.globalAlpha = fade;
    c.translate(cx, y);
    c.rotate(Math.sin(t * 1.1) * 0.025);
    const rx = big / 2;
    const ry = big * 0.37;
    const fill = c.createRadialGradient(0, ry * 0.15, 4, 0, 0, rx * 1.05);
    fill.addColorStop(0, '#ff7a3a');
    fill.addColorStop(0.5, '#d9261f');
    fill.addColorStop(1, '#8a0f1a');
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,205,110,.4)';
    c.lineWidth = 1.5;
    for (const u of [0.25, 0.55, 0.82]) {
      c.beginPath();
      c.ellipse(0, 0, rx * u, ry, 0, 0, TAU);
      c.stroke();
    }
    c.fillStyle = '#f3b93c';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.roundRect(-rx * 0.42, s * ry * 0.97 - big * 0.03, rx * 0.84, big * 0.06, 4);
      c.fill();
    }
    c.strokeStyle = '#f3b93c';
    c.lineWidth = 2;
    for (let i = -4; i <= 4; i++) {
      c.beginPath();
      c.moveTo(i * rx * 0.07, ry * 1.04);
      c.quadraticCurveTo(i * rx * 0.08, ry * 1.25, i * rx * 0.08 + Math.sin(t * 2.4 + i * 0.3) * 5, ry * 1.45);
      c.stroke();
    }
    const s = mix(0.5, 1, spring(lit));
    c.scale(s, s);
    c.globalAlpha = fade * clamp(lit * 2);
    c.font = display(px, 800);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#5c0813';
    c.fillText(champion, 0, px * 0.06);
    c.fillStyle = '#ffeeb8';
    c.fillText(champion, 0, 0);
    c.restore();
  }

  function draw(t: number) {
    begin();
    close(t, T.end);
    const fade = 1 - span(t, T.leave, T.end - 0.4);
    c.fillStyle = vertical([[0, '#0b0f2c'], [0.55, '#2b1f4d'], [0.8, '#80395a'], [0.8, '#2a1c3f'], [1, '#090b1d']]);
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = (0.3 + 0.5 * noise(i)) * (0.7 + 0.3 * Math.sin(t * 2 + i));
      c.fillRect(noise(i + 1) * W, noise(i + 2) * H * 0.55, 1.5, 1.5);
    }
    const moon = Math.min(W, H) * 0.075;
    const [mx, my] = [W * 0.8, H * 0.13];
    c.globalCompositeOperation = 'lighter';
    light(lights.moon, mx, my, moon * 9, 0.35);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = '#f5f0dc';
    c.beginPath();
    c.arc(mx, my, moon, 0, TAU);
    c.fill();
    mountains(shore, H * 0.2, 2, '#3a2450');
    mountains(shore, H * 0.11, 5, '#231839');
    // Brilho na água.
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const y = shore + ((i + 0.5) / 26) * (H - shore);
      const w = moon * (1 + i * 0.1) * (0.6 + 0.4 * Math.sin(t * 2 + i * 2));
      c.globalAlpha = 0.16;
      c.fillStyle = '#dfe9ff';
      c.fillRect(mx - w + Math.sin(t * 1.5 + i) * 6, y, w * 2, 2);
      c.globalAlpha = 0.1 * span(t, T.many, T.dragon) * fade;
      c.fillStyle = '#ff9340';
      const g = W * (0.2 + 0.3 * noise(i));
      c.fillRect(cx - g + Math.sin(t + i * 3) * 24, y, g * 2, 3);
    }
    c.globalCompositeOperation = 'source-over';

    swarm.forEach((s, i) => {
      const age = t - s.at;
      if (age < 0) return;
      let x = s.x + Math.sin(t * 0.8 + i) * 12;
      let y = shore - age * s.speed * (0.7 + age * 0.06);
      let size = s.size * (0.5 + 0.5 * span(age, 0, 1));
      let alpha = span(age, 0, 0.6) * fade;
      if (i < SCALES) {
        const k = easeInOut(span(t, T.gather + noise(i) * 0.9, T.dragon + 0.1 + i * 0.008));
        const [gx, gy] = segment(i, t);
        x = mix(x, gx, k);
        y = mix(y, gy, k);
        size = mix(size, 0.4, k);
        alpha *= 1 - span(t, T.dragon - 0.1 + i * 0.008, T.dragon + 0.4 + i * 0.008);
      }
      lantern(x, y, size, alpha);
    });

    // Cada um que saiu solta a sua, com o nome.
    losers.forEach((l, i) => {
      const n = losers.length;
      const age = t - T.names - (i / n) * 2.6;
      if (age < 0) return;
      const lane = n === 1 ? 0.5 : 0.16 + 0.68 * (((i * 2) % n) / Math.max(1, n - 1));
      const x = W * lane + Math.sin(t * 0.9 + i * 2) * 10;
      const y = shore + 10 - age * H * 0.14;
      const size = clamp(W / 420, 0.85, 1.4) * (1 - 0.25 * span(age, 2, 6));
      const alpha = span(age, 0, 0.5) * (1 - span(t, T.gather, T.gather + 1));
      lantern(x, y, size, alpha);
      c.globalAlpha = alpha;
      c.fillStyle = '#ffe9c0';
      c.font = display(18, 650);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(l.name, clamp(x, 60, W - 60), y + lh * size * 0.5 + 14);
    });

    crest(t);
    dragon(t);

    if (t > T.name) {
      c.globalCompositeOperation = 'lighter';
      const age = t - T.name;
      for (let i = 0; i < 110; i++) {
        const k = (age * (0.14 + noise(i) * 0.12) + noise(i + 9)) % 1;
        light(lights.gold, noise(i + 31) * W + Math.sin(t + i) * 16, k * H, 5 + noise(i + 3) * 10, Math.sin(k * Math.PI) * 0.8 * fade * span(age, 0, 1));
      }
      c.globalCompositeOperation = 'source-over';
    }
    light(lights.gold, cx, homeY, far * 1.4, Math.max(0, 0.7 - Math.abs(t - T.name) * 2));
    caption(shore + (H - shore) * 0.36, span(t, T.name + 0.9, T.name + 1.6) * fade, '#ffeeb8');
  }

  function sound(audio: AudioContext) {
    const { tone, wind, key, chord, stop } = synth(audio);
    const penta = [0, 2, 4, 7, 9];
    const note = (i: number) => key(Math.floor(i / 5) * 12 + penta[((i % 5) + 5) % 5]!);
    /** Corda dedilhada, com a afinação cedendo um pouco. */
    const pluck = (at: number, i: number, gain = 0.2) => {
      tone(at, note(i) * 1.012, gain, 1.5, 'triangle', note(i));
      tone(at, note(i) * 2, gain * 0.3, 0.5);
    };
    chord(0.1, [-24, -17, -12], 0.12, 8, 'sine', 2);
    for (let i = 0; i < 5; i++) wind(i * 1.6, 1.6, 0.05, 500, 300);
    losers.forEach((_, i) => pluck(T.names + (i / losers.length) * 2.6, 9 - i, 0.28));
    [4, 5, 7, 6, 4, 2, 4, 5, 7, 9, 8, 7, 5, 7, 9, 10].forEach((n, i) => pluck(T.many + i * 0.19, n, 0.13));
    // Tambores chamam o dragão.
    const drum = (at: number, gain: number) => {
      tone(at, 130, gain, 0.42, 'sine', 48);
      wind(at, 0.07, gain * 0.5, 1400, 400);
    };
    for (let i = 0; i < 14; i++) drum(T.gather + (1 - (1 - i / 14) ** 1.4) * (T.name - T.gather - 0.2), 0.2 + i * 0.035);
    wind(T.dragon - 0.8, 1.1, 0.5, 250, 1600, true);
    tone(T.dragon + 0.2, 75, 0.35, 1.4, 'sawtooth', 46, 0.2);
    [1, 1.48, 1.93, 2.55, 2.9].forEach((p, i) => tone(T.name, 92 * p, 0.34 / (i + 1), 6 - i * 0.6));
    drum(T.name, 0.9);
    chord(T.name, [-12, -5, 0, 7], 0.1, 6, 'triangle', 0.2);
    const tune = [7, 9, 10, 9, 7, 5, 7, 4, 5, 7, 9, 10, 12, 10, 12, 14];
    tune.forEach((n, i) => pluck(T.name + 0.5 + i * 0.36, n, 0.24));
    for (let i = 0; i < 16; i++) drum(T.name + 0.5 + i * 0.36, i % 4 ? (i % 2 ? 0.14 : 0.25) : 0.5);
    for (let i = 0; i < 12; i++) tone(T.name + 3.4 + i * 0.25, note(15 + Math.floor(noise(i) * 5)), 0.05, 1.2);
    return stop;
  }

  return { end: T.end, draw, sound };
};
