import { TAU, clamp, createStage, display, easeInOut, easeOut, glow, mix, noise, span, spring, synth, type MakeFinale } from './kit';

/** Foguete: passa pelos balões de quem ficou no caminho e finca a bandeira na Lua. */
const T = { count: 0.4, launch: 3.4, pass: 4.7, space: 9, land: 11.6, flag: 12.7, leave: 18, end: 19.3 };
const BALLOONS = ['#ee4266', '#3bceac', '#ffb52e', '#8f6fe8', '#4d9de0', '#ff8c42', '#7cc242'];

export const moon: MakeFinale = (canvas, party) => {
  const { c, W, H, cx, far, champion, losers, fit, light, caption, begin, close } = createStage(canvas, party);
  const lights = { white: glow('#ffffff'), fire: glow('#ffb04a'), blue: glow('#8fc7ff') };
  const size = Math.min(H * 0.2, W * 0.42);
  const pad = H * 0.82;
  const moonY = H * 0.74;
  const passAt = (i: number) => T.pass + ((i + 0.3) / losers.length) * (T.space - T.pass - 0.3);

  /** Cores do céu por altura: dia, entardecer, espaço. */
  const sky = (t: number) => {
    const k = span(t, T.launch + 0.5, T.space + 0.4);
    const stops: [number, number[], number[]][] = [
      [0, [84, 178, 232], [196, 234, 250]],
      [0.45, [52, 92, 178], [255, 176, 132]],
      [0.75, [22, 24, 74], [96, 62, 132]],
      [1, [5, 6, 20], [14, 16, 44]],
    ];
    const i = Math.max(0, stops.findIndex((s) => s[0] >= k) - 1);
    const [a, b] = [stops[i]!, stops[i + 1]!];
    const u = span(k, a[0], b[0]);
    const color = (n: 1 | 2) => `rgb(${a[n].map((v, j) => Math.round(mix(v, b[n][j]!, u))).join()})`;
    const fill = c.createLinearGradient(0, 0, 0, H);
    fill.addColorStop(0, color(1));
    fill.addColorStop(1, color(2));
    return fill;
  };

  /** Quanto o chão já ficou para trás, em alturas de tela. */
  const climbed = (t: number) => 0.16 * Math.max(0, t - T.launch - 0.3) ** 2.4;

  function rocket(x: number, y: number, h: number, tilt: number, fire: number, t: number) {
    const w = h * 0.34;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    if (fire) {
      c.globalCompositeOperation = 'lighter';
      light(lights.fire, 0, h * 0.12, h * 1.7 * fire, 0.7);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      for (const [color, k] of [['#f0562c', 1], ['#ffb02e', 0.7], ['#fff6c9', 0.4]] as const) {
        const long = h * 0.75 * k * fire * (1 + 0.16 * Math.sin(t * 47) + 0.1 * Math.sin(t * 71));
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(-w * 0.3 * k - 2, -h * 0.02);
        c.quadraticCurveTo(-w * 0.42 * k, long * 0.45, 0, long);
        c.quadraticCurveTo(w * 0.42 * k, long * 0.45, w * 0.3 * k + 2, -h * 0.02);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    c.fillStyle = '#c3203a';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * w * 0.4, -h * 0.34);
      c.quadraticCurveTo(side * w * 1, -h * 0.2, side * w * 0.95, h * 0.04);
      c.lineTo(side * w * 0.36, -h * 0.07);
      c.fill();
    }
    c.fillStyle = '#3a4560';
    c.fillRect(-w * 0.28, -h * 0.06, w * 0.56, h * 0.06);
    const hull = new Path2D();
    hull.moveTo(0, -h);
    hull.bezierCurveTo(w * 0.62, -h * 0.74, w * 0.6, -h * 0.3, w * 0.36, -h * 0.05);
    hull.lineTo(-w * 0.36, -h * 0.05);
    hull.bezierCurveTo(-w * 0.6, -h * 0.3, -w * 0.62, -h * 0.74, 0, -h);
    const metal = c.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
    metal.addColorStop(0, '#ffffff');
    metal.addColorStop(0.55, '#f0f3fa');
    metal.addColorStop(1, '#b4bfd6');
    c.fillStyle = metal;
    c.fill(hull);
    c.save();
    c.clip(hull);
    c.fillStyle = '#c3203a';
    c.fillRect(-w, -h, w * 2, h * 0.24);
    c.fillRect(-w, -h * 0.2, w * 2, h * 0.055);
    c.restore();
    // Janela com a tripulação.
    c.fillStyle = '#3a4560';
    c.beginPath();
    c.arc(0, -h * 0.55, w * 0.31, 0, TAU);
    c.fill();
    c.fillStyle = '#8fd8ff';
    c.beginPath();
    c.arc(0, -h * 0.55, w * 0.24, 0, TAU);
    c.fill();
    if (t < T.flag - 0.5) {
      c.fillStyle = '#0d2b28';
      c.beginPath();
      c.arc(-w * 0.07, -h * 0.56, w * 0.03, 0, TAU);
      c.arc(w * 0.07, -h * 0.56, w * 0.03, 0, TAU);
      c.fill();
      c.strokeStyle = '#0d2b28';
      c.lineWidth = w * 0.03;
      c.beginPath();
      c.arc(0, -h * 0.545, w * 0.09, 0.3, Math.PI - 0.3);
      c.stroke();
    }
    c.fillStyle = '#c3203a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `${w * 0.36}px serif`;
    c.fillText('♥\uFE0E', 0, -h * 0.3);
    c.restore();
  }

  const cloud = (x: number, y: number, r: number, alpha: number) => {
    c.globalAlpha = alpha;
    c.fillStyle = '#fff';
    c.beginPath();
    for (const [dx, dy, k] of [[-1.1, 0.12, 0.6], [-0.4, -0.25, 0.85], [0.45, -0.1, 0.75], [1.1, 0.16, 0.5]] as const) {
      c.moveTo(x + dx * r + k * r, y + dy * r);
      c.arc(x + dx * r, y + dy * r, k * r, 0, TAU);
    }
    c.roundRect(x - r * 1.5, y + r * 0.1, r * 3, r * 0.56, r * 0.28);
    c.fill();
  };

  function ground(t: number) {
    const off = climbed(t) * H;
    if (off > H * 1.6) return;
    c.globalAlpha = 1;
    for (const [color, base, high, seed] of [['#7cc07a', -0.05, 0.1, 1], ['#4f9f5d', 0.02, 0.07, 4], ['#2f7d4a', 0.07, 0.04, 2]] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, H * 3);
      for (let x = 0; x <= W + 10; x += 10) c.lineTo(x, pad + base * H + off - high * H * (0.5 + 0.5 * Math.sin((x - cx) / 160 + seed)));
      c.lineTo(W, H * 3);
      c.fill();
    }
    c.fillStyle = '#56607a';
    c.fillRect(cx - size * 0.5, pad + off, size, H * 0.03);
    c.fillStyle = '#d8453f';
    c.fillRect(cx - size * 0.52, pad - size * 1.15 + off, size * 0.07, size * 1.15);
    c.strokeStyle = '#d8453f';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(cx - size * 0.48, pad - size * 0.72 + off);
    c.lineTo(cx - size * (0.14 + 0.3 * span(t, T.launch - 0.5, T.launch)), pad - size * 0.72 + off);
    c.stroke();
    // Fumaça da partida
    for (let i = 0; i < 40; i++) {
      const age = t - T.launch + 0.35 - noise(i) * 1.1;
      if (age < 0) continue;
      const side = i % 2 ? 1 : -1;
      const r = size * (0.1 + 0.26 * easeOut(span(age, 0, 1.6))) * (0.7 + noise(i + 4) * 0.6);
      c.globalAlpha = 0.85 * (1 - span(age, 0.9, 3));
      c.fillStyle = i % 3 ? '#fff' : '#e4e7ee';
      c.beginPath();
      c.arc(cx + side * easeOut(span(age, 0, 1.8)) * W * (0.1 + 0.5 * noise(i + 2)), pad + off + size * 0.05 - noise(i + 7) * size * 0.3 * age, r, 0, TAU);
      c.fill();
    }
  }

  function balloon(i: number, t: number) {
    const l = losers[i]!;
    const pop = passAt(i);
    const age = t - pop;
    if (age < -2.3 || age > 1.6) return;
    const r = Math.min(size * 0.42, W * 0.145);
    const side = i % 2 ? 1 : -1;
    const x = cx + side * Math.min(W * 0.3, size * 1.5) + Math.sin(t * 2 + i) * 5;
    const y = H * 0.42 + age * H * 0.3 + (age > 0 ? age * age * H * 0.45 : 0);
    c.globalAlpha = 1;
    const color = BALLOONS[i % BALLOONS.length]!;
    if (age < 0) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x - r * 0.28, y + r * 1.18);
      c.bezierCurveTo(x - r * 1.5, y + r * 0.1, x - r * 1.05, y - r, x, y - r);
      c.bezierCurveTo(x + r * 1.05, y - r, x + r * 1.5, y + r * 0.1, x + r * 0.28, y + r * 1.18);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.28)';
      c.beginPath();
      c.moveTo(x - r * 0.1, y + r * 1.18);
      c.bezierCurveTo(x - r * 0.62, y + r * 0.1, x - r * 0.45, y - r, x, y - r);
      c.bezierCurveTo(x + r * 0.45, y - r, x + r * 0.62, y + r * 0.1, x + r * 0.1, y + r * 1.18);
      c.fill();
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = display(r * 0.62, 800);
      c.fillText(String(l.total), x, y - r * 0.08);
    } else {
      // Estourou, como no placar.
      for (let p = 0; p < 16; p++) {
        const a = (p / 16) * TAU;
        const d = r * (0.6 + 2.2 * easeOut(span(age, 0, 0.5)));
        c.globalAlpha = 1 - span(age, 0.2, 0.7);
        c.fillStyle = p % 3 ? color : '#fff';
        c.save();
        c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d);
        c.rotate(a + age * 8);
        c.fillRect(-r * 0.13, -r * 0.07, r * 0.26, r * 0.14);
        c.restore();
      }
      const k = spring(span(age, 0, 0.4));
      c.globalAlpha = 1 - span(age, 0.6, 1);
      c.fillStyle = '#fff';
      c.font = display(r * 0.55 * k, 850);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('pof!', x, H * 0.42);
    }
    // Cestinho
    const bx = x;
    const by = y + r * 1.62;
    c.globalAlpha = 1;
    c.strokeStyle = '#6a4a2c';
    c.lineWidth = 1.5;
    if (age < 0) {
      c.beginPath();
      for (const d of [-0.24, 0.24]) {
        c.moveTo(bx + d * r, y + r * 1.18);
        c.lineTo(bx + d * r, by);
      }
      c.stroke();
    } else {
      // Ninguém se machuca: o paraquedas abre na hora.
      const open = easeOut(span(age, 0.1, 0.5));
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(bx, by - r * 0.8 * open, r * 0.75 * open, Math.PI, 0);
      c.fill();
      c.beginPath();
      for (const d of [-0.74, 0, 0.74]) {
        c.moveTo(bx + d * r * open, by - r * 0.8 * open);
        c.lineTo(bx, by);
      }
      c.stroke();
    }
    c.fillStyle = '#b07a43';
    c.beginPath();
    c.roundRect(bx - r * 0.28, by, r * 0.56, r * 0.38, 4);
    c.fill();
    const label = Math.min(19, fit(l.name, W * 0.34, 19, 700));
    c.font = display(label, 700);
    const w = c.measureText(l.name).width + 16;
    const lx = clamp(bx, w / 2 + 6, W - w / 2 - 6);
    c.fillStyle = 'rgba(9,18,46,.78)';
    c.beginPath();
    c.roundRect(lx - w / 2, by + r * 0.5, w, label + 10, 7);
    c.fill();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(l.name, lx, by + r * 0.5 + label / 2 + 6);
  }

  function astronaut(x: number, y: number, h: number, t: number) {
    const dance = t > T.flag + 1 ? Math.sin(t * 5) : 0;
    c.save();
    c.translate(x, y);
    c.rotate(dance * 0.1);
    c.lineCap = 'round';
    c.strokeStyle = '#eef1f8';
    c.lineWidth = h * 0.17;
    c.beginPath();
    c.moveTo(-h * 0.11, -h * 0.3);
    c.lineTo(-h * 0.14 - dance * h * 0.04, -h * 0.08);
    c.moveTo(h * 0.11, -h * 0.3);
    c.lineTo(h * 0.14 - dance * h * 0.04, -h * 0.08);
    c.stroke();
    c.lineWidth = h * 0.13;
    c.beginPath();
    c.moveTo(-h * 0.2, -h * 0.52);
    c.lineTo(-h * 0.4, -h * (0.62 + 0.2 * dance));
    c.moveTo(h * 0.2, -h * 0.52);
    c.lineTo(h * 0.4, -h * (0.62 - 0.2 * dance));
    c.stroke();
    c.fillStyle = '#a9b4cc';
    c.beginPath();
    c.roundRect(-h * 0.27, -h * 0.64, h * 0.54, h * 0.34, h * 0.06);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(-h * 0.21, -h * 0.64, h * 0.42, h * 0.42, h * 0.1);
    c.fill();
    c.fillStyle = '#c3203a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `${h * 0.17}px serif`;
    c.fillText('♥\uFE0E', 0, -h * 0.43);
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, -h * 0.8, h * 0.23, 0, TAU);
    c.fill();
    c.fillStyle = '#16284f';
    c.beginPath();
    c.ellipse(0, -h * 0.79, h * 0.17, h * 0.145, 0, 0, TAU);
    c.fill();
    c.strokeStyle = '#ffd873';
    c.lineWidth = h * 0.022;
    c.beginPath();
    c.arc(-h * 0.06, -h * 0.79, h * 0.03, Math.PI, 0);
    c.moveTo(h * 0.09, -h * 0.79);
    c.arc(h * 0.06, -h * 0.79, h * 0.03, 0, Math.PI, true);
    c.moveTo(h * 0.05, -h * 0.75);
    c.arc(0, -h * 0.75, h * 0.05, 0, Math.PI);
    c.stroke();
    // Coroa por cima do capacete, claro.
    c.fillStyle = '#ffc53d';
    c.beginPath();
    c.moveTo(-h * 0.14, -h * 1);
    c.lineTo(-h * 0.17, -h * 1.17);
    c.lineTo(-h * 0.07, -h * 1.09);
    c.lineTo(0, -h * 1.21);
    c.lineTo(h * 0.07, -h * 1.09);
    c.lineTo(h * 0.17, -h * 1.17);
    c.lineTo(h * 0.14, -h * 1);
    c.fill();
    c.restore();
  }

  function onMoon(t: number) {
    const rise = easeInOut(span(t, T.space + 0.5, T.land - 0.2));
    if (!rise) return;
    const top = mix(H * 1.5, moonY, rise);
    // A Terra nasce ao fundo.
    const er = Math.min(W, H) * 0.13;
    const [ex, ey] = [W * 0.8, mix(H * 1.2, H * 0.17, rise)];
    c.globalCompositeOperation = 'lighter';
    light(lights.blue, ex, ey, er * 4.4, 0.5);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.save();
    c.beginPath();
    c.arc(ex, ey, er, 0, TAU);
    c.fillStyle = '#2b7fd0';
    c.fill();
    c.clip();
    c.fillStyle = '#4fae62';
    const drift = er * 0.1 * Math.sin(t * 0.3);
    c.beginPath();
    c.ellipse(ex - er * 0.2 + drift, ey + er * 0.25, er * 0.34, er * 0.55, -0.35, 0, TAU);
    c.ellipse(ex - er * 0.5 + drift, ey - er * 0.5, er * 0.45, er * 0.3, 0.4, 0, TAU);
    c.ellipse(ex + er * 0.7 + drift, ey - er * 0.1, er * 0.35, er * 0.6, 0.2, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(4,8,30,.45)';
    c.beginPath();
    c.arc(ex, ey, er * 1.5, 0, TAU);
    c.arc(ex - er * 0.45, ey - er * 0.25, er * 1.15, 0, TAU, true);
    c.fill();
    c.restore();

    const R = Math.max(W, H) * 1.25;
    const soil = c.createLinearGradient(0, top, 0, H);
    soil.addColorStop(0, '#f2f0e6');
    soil.addColorStop(1, '#8e90a6');
    c.fillStyle = soil;
    c.beginPath();
    c.arc(cx, top + R, R, 0, TAU);
    c.fill();
    for (let i = 0; i < 11; i++) {
      const x = ((i + 0.5) / 11) * W + (noise(i) - 0.5) * 40;
      const y = top + H * 0.05 + noise(i + 5) * H * 0.2 + ((x - cx) ** 2) / (2 * R);
      const r = 8 + noise(i + 9) * 26;
      c.fillStyle = 'rgba(96,98,122,.42)';
      c.beginPath();
      c.ellipse(x, y, r, r * 0.3, 0, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.beginPath();
      c.ellipse(x, y + r * 0.09, r * 0.92, r * 0.24, 0, 0, Math.PI);
      c.fill();
    }
    const settle = t - T.land;
    if (settle > 0) {
      for (let i = 0; i < 24; i++) {
        const k = span(settle, 0, 2.4);
        c.globalAlpha = 0.6 * (1 - k);
        c.fillStyle = '#dedccf';
        c.beginPath();
        c.arc(rocketX + (i % 2 ? 1 : -1) * easeOut(k) * size * (0.3 + noise(i) * 1.2), top - Math.sin(k * Math.PI) * size * 0.3 * noise(i + 3), size * 0.07 * (1 + k), 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    flag(t, top);
  }

  const rocketX = cx - Math.min(W * 0.3, size * 1.2);
  function flag(t: number, top: number) {
    const k = span(t, T.flag, T.flag + 0.45);
    if (!k) return;
    const w = Math.min(W * 0.66, H * 0.66);
    const h = Math.min(w * 0.46, H * 0.22);
    const x = cx - w * 0.36;
    const poleTop = top - size * 0.34 - h * 1.28;
    const drop = (1 - easeOut(k)) * -H * 0.5;
    c.globalAlpha = 1;
    c.fillStyle = '#d5dae6';
    c.beginPath();
    c.roundRect(x - 3, poleTop + drop, 6, top + 14 - poleTop, 3);
    c.fill();
    c.fillStyle = '#ffc53d';
    c.beginPath();
    c.arc(x, poleTop + drop, 7, 0, TAU);
    c.fill();
    const open = easeOut(span(t, T.flag + 0.35, T.flag + 1.05));
    if (!open) return;
    // Pano em tiras verticais, para ondular com o nome junto.
    const strips = 44;
    const px = fit(champion, w * 0.84, h * 0.62, 850);
    const wave = (u: number) => Math.sin(u * 7 - t * 4.5) * h * 0.06 * u;
    for (let i = 0; i < strips; i++) {
      const u = i / strips;
      const sx = x + 3 + u * w * open;
      const sw = (w * open) / strips + 0.8;
      c.save();
      c.beginPath();
      c.rect(sx, 0, sw, H);
      c.clip();
      c.translate(x + 3, poleTop + 10 + wave(u));
      c.scale(open, 1);
      c.fillStyle = '#c3203a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffc53d';
      c.fillRect(0, h * 0.07, w, h * 0.035);
      c.fillRect(0, h * 0.895, w, h * 0.035);
      c.fillStyle = '#fff';
      c.font = display(px, 850);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(champion, w / 2, h * 0.53);
      c.globalAlpha = 0.16 * (0.5 + 0.5 * Math.cos(u * 7 - t * 4.5));
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
      c.restore();
    }
  }

  function draw(t: number) {
    begin();
    close(t, T.end);
    const shake = Math.sin(Math.PI * span(t, T.launch - 0.4, T.launch + 2)) * 5;
    c.fillStyle = sky(t);
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(Math.sin(t * 61) * shake, Math.cos(t * 53) * shake);

    // Estrelas; no salto, viram riscos.
    const stars = span(t, 6.6, T.space);
    const warp = Math.sin(Math.PI * span(t, T.space - 1, T.land - 0.6));
    c.fillStyle = '#fff';
    for (let i = 0; i < 150 && stars; i++) {
      const pace = 30 + noise(i) * 60;
      const travel = climbed(Math.min(t, T.space)) * pace + 1400 * (0.4 + noise(i)) * easeInOut(span(t, T.space - 1, T.land - 0.4));
      const y = (noise(i + 2) * H + travel) % H;
      c.globalAlpha = stars * (0.4 + 0.6 * noise(i + 3)) * (0.75 + 0.25 * Math.sin(t * 3 + i));
      c.fillRect(noise(i + 1) * W, y, 1 + noise(i) * 1.6, 1.6 + warp * 90 * (0.3 + noise(i)));
    }
    // Nuvens
    for (let i = 0; i < 13; i++) {
      const y = H * (0.12 + noise(i) * 0.5) - Math.floor(i / 3) * H * 0.75 + climbed(t) * H * 0.62;
      if (y < -H * 0.3 || y > H * 1.3) continue;
      cloud(W * noise(i + 3) + t * 6, y, size * (0.22 + noise(i + 6) * 0.24), 0.88 * (1 - span(t, 6.5, 8.6)));
    }
    ground(t);
    onMoon(t);

    // O foguete: parte, fica no meio da tela enquanto tudo desce, e pousa.
    const up = easeInOut(span(t, T.launch, T.pass + 0.3));
    const land = easeInOut(span(t, T.space + 1, T.land));
    const fire = t > T.launch - 0.35 ? (t < T.land ? mix(easeOut(span(t, T.launch - 0.35, T.launch + 0.2)), 0.5, land) : 0) : 0;
    const h = size * mix(1, 0.9, land);
    rocket(
      mix(cx, rocketX, land) + Math.sin(t * 2.4) * 7 * up * (1 - land),
      mix(mix(pad, H * 0.62, up), moonY + 6, land),
      h,
      Math.sin(t * 2.4 + 1) * 0.05 * up * (1 - land),
      fire,
      t,
    );
    for (let i = 0; i < losers.length; i++) balloon(i, t);

    if (t < T.launch + 0.1) {
      const u = ((t - T.count) / (T.launch - T.count)) * 3;
      if (u >= 0) {
        const n = 3 - Math.min(2, Math.floor(u));
        const k = u % 1;
        c.globalAlpha = 1 - span(k, 0.7, 1);
        c.fillStyle = '#fff';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = display(Math.min(W * 0.5, H * 0.3) * mix(0.6, 1, spring(Math.min(1, k * 2))), 850);
        c.fillText(String(n), cx, H * 0.34);
      }
    }

    if (t > T.land + 0.3) {
      const out = easeInOut(span(t, T.land + 0.3, T.flag));
      const bounce = Math.abs(Math.sin((t - T.land) * 2.3)) * size * 0.3;
      const x = mix(rocketX + size * 0.1, cx + Math.min(W * 0.27, size * 1.1), out);
      c.globalAlpha = out;
      astronaut(x, moonY + H * 0.05 - bounce, size * 0.62, t);
    }
    if (t > T.flag + 0.6) {
      const age = t - T.flag - 0.6;
      // Com pouca gravidade, o confete não tem pressa.
      for (let i = 0; i < 120; i++) {
        const a = noise(i) * TAU;
        const reach = (0.15 + noise(i + 5) * 0.75) * (1 - Math.exp(-age * 1.5));
        c.save();
        c.globalAlpha = 0.95;
        c.translate(cx + Math.cos(a) * reach * W * 0.75, H * 0.42 + Math.sin(a) * reach * H * 0.6 + age * age * 3);
        c.rotate(t * (noise(i) - 0.5) * 5);
        c.scale(1, Math.cos(t * 2 + i));
        c.fillStyle = BALLOONS[i % BALLOONS.length]!;
        c.fillRect(-5, -3.5, 10, 7);
        c.restore();
      }
    }
    c.restore();
    light(lights.white, cx, H * 0.45, far * 1.6, 0.7 * Math.sin(Math.PI * span(t, T.flag + 0.5, T.flag + 1)));
    // Sobre o solo claro, a letra é escura.
    caption(Math.min(moonY + H * 0.14, H - 70), span(t, T.flag + 1.2, T.flag + 1.9), '#1c2140');
  }

  function sound(audio: AudioContext) {
    const { tone, wind, key, chord, stop } = synth(audio);
    for (let i = 0; i < 3; i++) tone(T.count + (i * (T.launch - T.count)) / 3, 660, 0.25, 0.22, 'square');
    tone(T.launch, 1320, 0.22, 0.6, 'square');
    wind(T.launch - 0.4, 1, 0.9, 120, 700, true);
    wind(T.launch + 0.6, 5.4, 0.8, 700, 170);
    tone(T.launch, 46, 0.6, 3.5, 'sawtooth', 70, 0.3);
    // Marcha da subida, um tom acima a cada volta.
    const lead = [0, 7, 12, 11, 7, 9, 4, 7];
    for (let i = 0; i < 24; i++) {
      const at = T.pass - 0.3 + i * 0.18;
      const n = lead[i % 8]! + Math.floor(i / 8) * 2;
      tone(at, key(n), 0.15, 0.3, 'sawtooth', undefined, 0.02);
      tone(at, key(n + 7), 0.08, 0.3, 'triangle');
      if (i % 2 === 0) tone(at, key(Math.floor(i / 8) * 2 - 24), 0.3, 0.25, 'triangle');
    }
    losers.forEach((_, i) => {
      const at = passAt(i);
      wind(at, 0.14, 0.7, 3200, 500);
      tone(at, 380, 0.4, 0.12, 'sine', 90);
      tone(at + 0.15, 1100, 0.1, 0.8, 'sine', 420, 0.05);
    });
    wind(T.space - 0.9, 1.9, 0.4, 300, 5000, true);
    chord(T.space + 0.8, [-12, -5, 2, 7], 0.1, 3, 'sine', 0.8);
    for (let i = 0; i < 4; i++) tone(T.space + 1.3 + i * 0.35, 1480, 0.07, 0.1);
    tone(T.land, 70, 0.7, 0.5, 'sine', 40);
    wind(T.land, 1.2, 0.3, 700, 200);
    tone(T.flag + 0.4, 190, 0.5, 0.2, 'triangle', 90);
    wind(T.flag + 0.4, 0.5, 0.35, 900, 2600);
    // Hino curto da chegada.
    const hymn: [number, number, number][] = [[0, 7, 0.3], [0.3, 7, 0.15], [0.45, 12, 0.6], [1.05, 14, 0.3], [1.35, 16, 0.6], [1.95, 14, 0.3], [2.25, 17, 0.5], [2.75, 16, 0.25], [3, 19, 1.6]];
    for (const [at, n, dur] of hymn) for (const d of [0, -5, -12]) tone(T.flag + 0.7 + at, key(n + d), d ? 0.08 : 0.17, dur + 0.25, 'sawtooth', undefined, 0.03);
    chord(T.flag + 0.7, [-24, -12, -5, 0], 0.1, 2.2, 'triangle', 0.1);
    chord(T.flag + 3.7, [-24, -12, 0, 4, 7], 0.11, 2.4, 'triangle', 0.1);
    for (let i = 0; i < 20; i++) tone(T.flag + 1 + i * 0.2, key(24 + [0, 2, 4, 7, 9][Math.floor(noise(i) * 5)]!), 0.045, 1);
    return stop;
  }

  return { end: T.end, draw, sound };
};
