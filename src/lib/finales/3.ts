import { GOLD, TAU, clamp, createStage, deck, display, easeInOut, easeOut, glow, mix, noise, span, spring, synth, type MakeFinale, type Sprite } from './kit';

/** Castelo de cartas: sobe com todo o cuidado, recebe uma visita e vira coroa. */
const T = { build: 0.7, top: 6.9, fly: 7.9, land: 10, fall: 10.9, rise: 12, crown: 13.6, leave: 18.2, end: 19.4 };
const LEVELS = 5;

/** Posição do centro e os dois lados da carta; com eles, qualquer giro em perspectiva é uma conta só. */
type Pose = [x: number, y: number, ux: number, uy: number, vx: number, vy: number];
const blend = (a: Pose, b: Pose, k: number) => a.map((n, i) => mix(n, b[i]!, k)) as Pose;

export const castle: MakeFinale = (canvas, party) => {
  const { c, W, H, dpr, cx, far, champion, rounds, fit, light, caption, begin, close, vertical } = createStage(canvas, party);
  const lights = { gold: glow(GOLD), lamp: glow('#ffe9b8') };
  const long = Math.min((W * 0.84) / 3.9, (H * 0.58) / 5.9);
  const wide = long / 1.42;
  const { cw, ch, back, faces } = deck(Math.max(wide, 40), dpr);
  const floor = H * 0.8;
  const half = long * 0.36;
  const step = long * 0.93;
  const depth: [number, number] = [wide * 0.5, -wide * 0.3];

  const cards: { pose: Pose; img: Sprite; at: number }[] = [];
  const place = (pose: Pose) => cards.push({ pose, img: cards.length % 3 === 1 ? faces[(cards.length * 7) % 52]! : back, at: 0 });
  for (let level = 0; level < LEVELS; level++) {
    const n = LEVELS - level;
    const base = floor - level * step;
    const apex = (i: number) => cx - wide * 0.25 + (i - (n - 1) / 2) * half * 2;
    for (let i = 0; i < n; i++) {
      for (const side of [-1, 1]) {
        place([apex(i) + (side * half) / 2 + depth[0] / 2, base - step / 2 + depth[1] / 2, ...depth, side * half, step]);
      }
    }
    for (let i = 0; i < n - 1; i++) place([apex(i) + half + depth[0] / 2, base - step + depth[1] / 2, ...depth, long, 0]);
  }
  // Cada vez mais devagar: no alto, ninguém respira.
  cards.forEach((card, i) => (card.at = T.build + (T.top - T.build - 0.6) * (i / cards.length) ** 1.25));
  const summit: Pose = [cx, floor - LEVELS * step - long * 0.5, wide, 0, 0, long];

  const nameY = H * 0.55;
  const crownW = Math.min(W * 0.74, H * 0.62);
  const crownH = crownW * 0.46;
  const crownY = nameY - crownH * 0.6 - 48;
  const px = fit(champion, W * 0.86, 130, 800);
  /** Faixa embaixo e cinco pontas em cima. */
  const crown = cards.map((_, i): Pose => {
    const band = 13;
    const size = crownW * 0.088;
    let x: number;
    let y: number;
    let a: number;
    if (i < band) {
      const u = (i / (band - 1)) * 2 - 1;
      x = u * crownW * 0.4;
      y = crownH * 0.42 - u * u * crownH * 0.1;
      a = -u * 0.22;
    } else {
      // Cada ponta tem cinco cartas; as duas que sobram engrossam a do meio.
      const n = i - band;
      const tip = n < 25 ? Math.floor(n / 5) - 2 : 0;
      const along = n < 25 ? (n % 5) - 2 : (n - 25.5) * 0.9;
      const s = (tip + along / 4) / 2.5;
      const up = n < 25 ? 1 - Math.abs(along) / 2 : 0.3;
      x = s * crownW * (0.42 + 0.07 * up);
      y = mix(crownH * 0.22, -crownH * (0.52 - 0.05 * Math.abs(tip)), up) - s * s * crownH * 0.12;
      a = s * 0.4;
    }
    return [cx + x, crownY + y, Math.cos(a) * size, Math.sin(a) * size, -Math.sin(a) * size * 1.42, Math.cos(a) * size * 1.42];
  });

  function paint(pose: Pose, img: Sprite) {
    const [x, y, ux, uy, vx, vy] = pose;
    c.save();
    c.transform(ux / cw, uy / cw, vx / ch, vy / ch, x - (ux + vx) / 2, y - (uy + vy) / 2);
    c.drawImage(img, 0, 0, cw, ch);
    c.restore();
  }

  /** O balanço cresce com a altura, e a visita piora tudo. */
  const sway = (t: number) =>
    Math.sin(t * 2.1) * 0.012 * span(t, 3, 7) +
    Math.sin((t - T.land) * 13) * 0.06 * (t > T.land ? Math.exp(-(t - T.land) * 3) : 0) +
    0.34 * span(t, T.land + 0.35, T.fall + 0.25) ** 3;
  const tilt = (pose: Pose, t: number): Pose => {
    const up = (floor - pose[1]) / (LEVELS * step);
    return [pose[0] + sway(t) * up * up * LEVELS * step, pose[1], ...(pose.slice(2) as [number, number, number, number])];
  };
  const spun = (pose: Pose, a: number): Pose => {
    const [x, y, ux, uy, vx, vy] = pose;
    const [s, k] = [Math.sin(a), Math.cos(a)];
    return [x, y, ux * k - uy * s, ux * s + uy * k, vx * k - vy * s, vx * s + vy * k];
  };

  function poseAt(i: number, t: number): Pose {
    const card = cards[i]!;
    if (t < T.fall) {
      const k = easeOut(span(t, card.at, card.at + 0.55));
      const side = i % 2 ? 1 : -1;
      const from = spun([cx + side * W * 0.75, H * (0.2 + 0.4 * noise(i)), wide, 0, 0, long], side * 2);
      return tilt(blend(from, card.pose, k), t);
    }
    const age = Math.min(t, T.rise + 0.6) - T.fall;
    const start = tilt(card.pose, T.fall);
    const late = Math.max(0, age - 0.3 * (1 - (floor - card.pose[1]) / (LEVELS * step)));
    const rest = floor + H * 0.05 * noise(i + 3) + H * 0.03;
    const down = Math.min(rest, start[1] + 1500 * late * late);
    const fallen = spun(start, (noise(i + 9) - 0.5) * 9 * Math.min(late, 0.7));
    fallen[0] += (noise(i + 1) - 0.35) * W * 0.7 * Math.min(late, 0.75);
    fallen[1] = down;
    const up = span(t, T.rise + noise(i) * 0.3, T.rise + 1.1 + noise(i) * 0.3);
    if (!up) return fallen;
    // Sobem em espiral e cada uma acha o seu lugar.
    const a = i * 0.9 + t * 4;
    const orbit = spun([cx + Math.cos(a) * crownW * 0.55, crownY + crownH * 0.2 + Math.sin(a) * crownH * 0.35, wide, 0, 0, long], a);
    const whirl = blend(fallen, orbit, easeInOut(up));
    const settle = easeInOut(span(t, T.crown - 0.6 + i * 0.012, T.crown + 0.35 + i * 0.012));
    const bob: Pose = [...crown[i]!];
    bob[1] += Math.sin(t * 2 + i * 0.35) * 3;
    const drop = Math.max(0, t - T.leave - noise(i) * 0.3);
    const settled = spun(blend(whirl, bob, settle), drop * (noise(i) - 0.5) * 8);
    settled[1] += 1400 * drop * drop;
    return settled;
  }

  function heroAt(t: number): Pose {
    const placed = tilt(blend([cx, -long, wide, 0, 0, long], summit, easeInOut(span(t, T.top - 0.3, T.top + 0.7))), Math.min(t, T.fall));
    // O castelo cai, e a última carta nem percebe.
    const size = crownW * 0.17;
    const float: Pose = [cx, crownY + crownH * 0.12 + Math.sin(t * 2) * 3, size, 0, 0, size * 1.42];
    const k = easeInOut(span(t, T.rise + 0.3, T.crown));
    const flip = Math.cos(k * TAU);
    const pose = blend(placed, float, k);
    pose[2] *= Math.abs(flip) < 0.05 ? 0.05 : flip;
    pose[1] += 1400 * Math.max(0, t - T.leave - 0.2) ** 2;
    return pose;
  }

  /** A visita. */
  function fly(t: number) {
    if (t < T.fly || t > T.leave) return;
    const rest = heroAt(t);
    const k = span(t, T.fly, T.land);
    const wander = (1 - k) ** 0.7;
    const gone = span(t, T.fall, T.rise);
    const again = easeInOut(span(t, T.crown + 1.6, T.crown + 2.8));
    let x = rest[0] + Math.sin(t * 5.3) * W * 0.3 * wander + Math.sin(t * 13) * 20 * wander;
    let y = rest[1] - Math.abs(rest[5]) / 2 - 3 - Math.abs(Math.cos(t * 4.1)) * H * 0.13 * wander;
    if (t > T.fall) {
      const away = Math.max(0, gone * (1 - again));
      x += away * W * 0.8;
      y -= away * H * 0.3 + Math.sin(t * 9) * 12 * away;
    }
    const buzzing = (k < 1 || (gone > 0 && again < 1));
    const u = clamp(W * 0.012, 4.5, 8);
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(220,240,255,.75)';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.ellipse(x + side * u * 0.9, y - u * (buzzing ? 1 + Math.sin(t * 90) * 0.5 : 0.7), u * 1.15, u * 0.5, side * (buzzing ? -0.5 : 0.5), 0, TAU);
      c.fill();
    }
    c.fillStyle = '#10100f';
    c.beginPath();
    c.ellipse(x, y - u * 0.3, u * 0.75, u, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#d8402f';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(x + side * u * 0.36, y - u * 1.15, u * 0.34, 0, TAU);
      c.fill();
    }
  }

  function draw(t: number) {
    begin();
    close(t, T.end);
    const party = span(t, T.rise + 0.8, T.crown + 0.3);
    c.fillStyle = vertical([[0, '#1c0f16'], [0.72, '#43202a'], [1, '#2a141b']]);
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
    c.fillStyle = vertical([[0, '#0f6a5f'], [1, '#073a36']], floor - H * 0.05, H);
    c.beginPath();
    c.ellipse(cx, floor + H * 0.2, W * 0.95, H * 0.25, 0, 0, TAU);
    c.fill();
    c.globalCompositeOperation = 'lighter';
    light(lights.lamp, cx, H * 0.36, far * 1.15, 0.28 + 0.1 * party);
    c.globalCompositeOperation = 'source-over';
    if (party) {
      c.fillStyle = GOLD;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + t * 0.08;
        c.globalAlpha = 0.1 * party * (1 - span(t, T.leave, T.end - 0.3));
        c.beginPath();
        c.moveTo(cx, crownY);
        c.lineTo(cx + Math.cos(a) * far, crownY + Math.sin(a) * far);
        c.lineTo(cx + Math.cos(a + 0.19) * far, crownY + Math.sin(a + 0.19) * far);
        c.fill();
      }
    }
    // Sombra do castelo no pano.
    c.globalAlpha = 0.35 * span(t, 1, 2.4) * (1 - span(t, T.rise, T.rise + 0.5));
    c.fillStyle = '#021a18';
    c.beginPath();
    c.ellipse(cx, floor + 4, LEVELS * half * 1.25, long * 0.24, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;

    c.globalCompositeOperation = 'lighter';
    light(lights.gold, cx, crownY, crownW * 2, 0.4 * party * (1 - span(t, T.leave, T.leave + 0.8)));
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    const crowned = t > T.crown - 0.5;
    for (let i = 0; i < cards.length; i++) if (t > cards[i]!.at) paint(poseAt(i, t), crowned && i < 13 ? back : cards[i]!.img);
    if (t > T.top - 0.3) paint(heroAt(t), faces[1]!);

    if (party) {
      c.globalCompositeOperation = 'lighter';
      const out = 1 - span(t, T.leave, T.leave + 0.8);
      for (let i = 0; i < 70; i++) {
        const k = (t * (0.16 + noise(i) * 0.14) + noise(i + 30)) % 1;
        light(lights.gold, noise(i + 60) * W, H * (1 - k), 5 + 11 * noise(i + 7), party * out * Math.sin(k * Math.PI));
      }
      c.globalCompositeOperation = 'source-over';
      const k = span(t, T.crown + 0.2, T.crown + 1);
      if (k) {
        const s = mix(0.3, 1, spring(k));
        c.save();
        c.globalAlpha = clamp(k * 3) * out;
        c.translate(cx, nameY + px * 0.2);
        c.scale(s, s);
        c.font = display(px, 800);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#3a0d17';
        c.fillText(champion, 0, px * 0.05);
        c.fillStyle = '#ffe3a0';
        c.fillText(champion, 0, 0);
        c.restore();
      }
      caption(nameY + px * 0.85 + 22, span(t, T.crown + 1, T.crown + 1.6) * out);
    }
    fly(t);
  }

  function sound(audio: AudioContext) {
    const { tone, wind, key, chord, stop } = synth(audio);
    // Pizzicato na ponta dos pés: uma nota por carta.
    const walk = [0, 3, 7, 3, 8, 7, 3, 2, 0, 3, 7, 12, 11, 7, 5, 2];
    cards.forEach(({ at }, i) => {
      tone(at + 0.42, key(walk[i % 16]! - 12 + 12 * Math.floor(i / 20)), 0.26, 0.28, 'triangle');
      wind(at + 0.4, 0.05, 0.16, 3200, 1500);
    });
    for (let i = 0; i < Math.min(rounds, 12); i++) tone(T.top + i * 0.08, 90 + i * 2, 0.06, 0.08);
    tone(T.top + 0.62, key(12), 0.25, 1.4, 'triangle');
    for (let i = 0; i < 42; i++) tone(T.fly + i * 0.05, 205 + Math.sin(i * 0.8) * 42, 0.075, 0.07, 'sawtooth');
    tone(T.land, 900, 0.25, 0.07, 'sine', 500);
    for (let i = 0; i < 6; i++) tone(T.land + 0.25 + i * 0.1, 320 + i * 35, 0.05, 0.12, 'sawtooth', 260 + i * 35);
    for (let i = 0; i < 46; i++) wind(T.fall + 0.1 + noise(i) * 0.9, 0.07, 0.4, 3800, 900);
    tone(T.fall + 0.45, 120, 0.7, 0.9, 'sine', 38);
    wind(T.rise, T.crown - T.rise, 0.35, 400, 5200, true);
    for (let i = 0; i < 24; i++) tone(T.rise + 0.1 + i * 0.06, key([0, 4, 7, 11][i % 4]! + 12 * Math.floor(i / 8)), 0.12, 0.6, 'triangle');
    // Fanfarra.
    const horn = (at: number, notes: number[], dur: number) => notes.forEach((n) => tone(at, key(n), 0.11, dur, 'sawtooth', undefined, 0.03));
    tone(T.crown, 98, 0.8, 1.4, 'sine', 42);
    horn(T.crown, [0, 4, 7], 0.18);
    horn(T.crown + 0.2, [0, 4, 7], 0.18);
    horn(T.crown + 0.4, [0, 4, 7], 0.18);
    horn(T.crown + 0.6, [5, 9, 12], 0.5);
    horn(T.crown + 1.1, [7, 11, 14], 0.5);
    horn(T.crown + 1.6, [12, 16, 19], 1.8);
    chord(T.crown + 1.6, [-24, -12, 0, 7], 0.12, 3.4, 'triangle', 0.05);
    for (let i = 0; i < 18; i++) tone(T.crown + 1.7 + i * 0.13, key(24 + [0, 4, 7, 9][Math.floor(noise(i) * 4)]!), 0.08, 1);
    for (let i = 0; i < 14; i++) tone(T.crown + 1.6 + i * 0.08, 210 + Math.sin(i) * 35, 0.03, 0.09, 'sawtooth');
    return stop;
  }

  return { end: T.end, draw, sound };
};
