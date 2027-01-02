import { TAU, clamp, createStage, deck, display, easeInOut, easeOut, glow, mix, noise, span, synth, textPoints, type MakeFinale } from './kit';

/** Fundo do mar: um cardume de cartas se abre para uma baleia que traz o nome escrito em luz. */
const T = { school: 1, jelly: 1.6, part: 7.2, whale: 7.4, name: 11.2, go: 16.2, leave: 18, end: 19.4 };

export const sea: MakeFinale = (canvas, party) => {
  const { c, W, H, dpr, cx, far, champion, losers, fit, light, caption, begin, close, vertical } = createStage(canvas, party);
  const lights = { aqua: glow('#7ff5e6'), white: glow('#ffffff'), pink: glow('#ff9ad5'), violet: glow('#b69cff'), gold: glow('#ffe08a') };
  const { cw, ch, back, faces } = deck(clamp(Math.min(W, H) * 0.075, 26, 46), dpr);
  const cy = H * 0.44;
  const L = W < H ? W * 1.8 : Math.min(W * 1.1, H * 2);
  const fat = Math.min(L * 0.135, H * 0.24);
  const px = fit(champion, L * 0.36, fat * 0.95, 800);
  const dots = textPoints(champion, px, 560);

  /** Onde o centro do nome está: chega devagar, quase para e segue viagem. */
  const swim = (t: number) => {
    const arrive = 1 - span(t, T.whale, T.name + 0.4);
    const go = Math.max(0, t - T.go);
    return cx + arrive ** 2.2 * (W * 0.6 + L * 0.5) - (t - T.name) * 5 - go * go * W * 0.42;
  };
  const lift = (t: number) => cy + Math.sin(t * 0.7) * H * 0.012 - Math.max(0, t - T.go) ** 2 * H * 0.03;
  /** Ao longo do corpo, `s` vai da boca (0) à cauda (1); o nome fica no flanco, em torno de 0,3. */
  const FLANK = 0.3;
  const spine = (s: number, t: number) => Math.sin(t * 1.5 - s * 3.4) * L * 0.055 * Math.max(0, s - 0.3) ** 1.4 * 1.7;
  const girth = (s: number) => {
    if (s < 0.3) return fat * (0.42 + 0.58 * Math.sin((s / 0.3) * (Math.PI / 2)) ** 0.8);
    return fat * (0.07 + 0.93 * Math.cos(((s - 0.3) / 0.7) * (Math.PI / 2)) ** 1.15);
  };

  function whale(t: number) {
    const X = swim(t);
    const Y = lift(t);
    if (X < -L || X > W + L) return;
    const at = (s: number, v: number): [number, number] => [X + (s - FLANK) * L, Y + spine(s, t) + v * girth(s)];
    c.globalCompositeOperation = 'lighter';
    light(lights.aqua, X, Y, L * 0.95, 0.16);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;

    // Cauda
    const [tx, ty] = at(1, 0);
    const slope = Math.atan2(spine(1, t) - spine(0.94, t), L * 0.06);
    c.save();
    c.translate(tx, ty);
    c.rotate(slope);
    c.fillStyle = '#123f63';
    const beat = Math.cos(t * 1.5 - 3.4);
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(-L * 0.02, -fat * 0.07);
      c.bezierCurveTo(L * 0.03, side * fat * 0.25, L * 0.06, side * fat * (0.62 + 0.18 * beat), L * 0.125, side * fat * (0.72 + 0.24 * beat));
      c.bezierCurveTo(L * 0.1, side * fat * 0.4, L * 0.085, side * fat * 0.15, L * 0.06, 0);
      c.lineTo(-L * 0.02, fat * 0.07);
      c.fill();
    }
    c.restore();

    const body = new Path2D();
    const steps = 48;
    for (let i = 0; i <= steps; i++) body.lineTo(...at(i / steps, -1));
    for (let i = steps; i >= 0; i--) body.lineTo(...at(i / steps, i / steps < 0.3 ? 0.86 : 0.8));
    const [nx, ny] = at(0, 0);
    body.quadraticCurveTo(nx - L * 0.035, ny, ...at(0, -1));
    c.fillStyle = vertical([[0, '#3a86ab'], [0.35, '#1d5b86'], [1, '#0c2b4c']], Y - fat, Y + fat);
    c.fill(body);
    c.save();
    c.clip(body);
    // Barriga clara, com as pregas.
    c.fillStyle = '#a9d3da';
    c.globalAlpha = 0.85;
    c.beginPath();
    c.moveTo(nx - L * 0.05, ny + fat * 0.12);
    for (let i = 0; i <= 30; i++) {
      const s = (i / 30) * 0.62;
      c.lineTo(...at(s, 0.3 + 0.65 * (s / 0.62) ** 1.6));
    }
    c.lineTo(...at(0.62, 1.4));
    c.lineTo(...at(0, 2));
    c.fill();
    c.strokeStyle = '#4d8fa6';
    c.globalAlpha = 0.55;
    c.lineWidth = Math.max(1, fat * 0.012);
    for (let g = 0; g < 6; g++) {
      c.beginPath();
      for (let i = 0; i <= 20; i++) c.lineTo(...at(0.01 + (i / 20) * (0.5 - g * 0.03), 0.42 + g * 0.09 + (i / 20) ** 2 * 0.22));
      c.stroke();
    }
    // Luz da superfície nas costas.
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = '#9fe8ff';
    for (let i = 0; i < 9; i++) {
      c.globalAlpha = 0.14;
      c.lineWidth = fat * 0.07;
      const s = ((i / 9 + t * 0.03) % 1) * 0.9;
      c.beginPath();
      c.moveTo(...at(s, -1));
      c.quadraticCurveTo(...at(s + 0.02, -0.75), ...at(s + 0.06, -0.6 + 0.1 * Math.sin(t * 2 + i)));
      c.stroke();
    }
    c.restore();
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;

    // Boca e olho
    c.strokeStyle = '#0a2440';
    c.lineWidth = Math.max(1.5, fat * 0.022);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(...at(0, 0.1));
    c.quadraticCurveTo(...at(0.05, 0.05), ...at(0.085, 0.36));
    c.stroke();
    const [ex, ey] = at(0.098, 0.13);
    const blink = Math.abs((t % 4.3) - 2.2) < 0.09 ? 0.1 : 1;
    c.fillStyle = '#dff6ff';
    c.beginPath();
    c.ellipse(ex, ey, fat * 0.07, fat * 0.055 * blink, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#06121f';
    c.beginPath();
    c.ellipse(ex - fat * 0.008, ey, fat * 0.043, fat * 0.043 * blink, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(ex - fat * 0.02, ey - fat * 0.016 * blink, fat * 0.013, 0, TAU);
    c.fill();
    // Nadadeira
    const flap = Math.sin(t * 1.1) * 0.35;
    const [fx, fy] = at(0.19, 0.66);
    c.save();
    c.translate(fx, fy);
    c.rotate(0.75 + flap);
    c.fillStyle = '#17486f';
    c.beginPath();
    c.moveTo(-L * 0.016, 0);
    c.bezierCurveTo(L * 0.05, -fat * 0.14, L * 0.13, -fat * 0.06, L * 0.155, fat * 0.14);
    c.bezierCurveTo(L * 0.1, fat * 0.22, L * 0.04, fat * 0.2, -L * 0.016, fat * 0.12);
    c.fill();
    c.restore();
    // Barbatana das costas
    c.fillStyle = '#1b527b';
    c.beginPath();
    c.moveTo(...at(0.68, -0.95));
    c.quadraticCurveTo(...at(0.72, -1.3), ...at(0.755, -1.75));
    c.quadraticCurveTo(...at(0.75, -1.2), ...at(0.775, -0.9));
    c.fill();

    // O nome acende ponto a ponto, da cabeça para a cauda.
    c.globalCompositeOperation = 'lighter';
    const nameAt = -0.24;
    for (let i = 0; i < 70; i++) {
      const s = 0.1 + noise(i) * 0.8;
      const [x, y] = at(s, -0.85 + noise(i + 9) * 0.9);
      light(lights.aqua, x, y, fat * 0.06, 0.5 + 0.4 * Math.sin(t * 2 + i));
    }
    const inked = span(t, T.name - 0.2, T.name + 1);
    dots.forEach(([dx, dy], i) => {
      const k = span(t, T.name - 0.7 + (dx / px) * 0.09 + 0.3, T.name + (dx / px) * 0.09 + 0.3);
      if (!k) return;
      const y = Y + nameAt * fat + dy;
      const flare = 1 + 1.6 * Math.sin(Math.PI * k);
      light(i % 4 ? lights.aqua : lights.white, X + dx, y, clamp(px * 0.13, 4, 17) * flare, k * (0.75 + 0.25 * Math.sin(t * 3 + i)));
    });
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = inked * 0.85;
    c.fillStyle = '#eafffb';
    c.font = display(px, 800);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(champion, X, Y + nameAt * fat);
    c.globalAlpha = 1;
  }

  /** Cada carta nada no cardume; quando a baleia chega, todas abrem caminho. */
  const N = 130;
  function school(t: number) {
    const order = Array.from({ length: N }, (_, i) => {
      const a = i * 2.39996 + t * (0.9 + noise(i) * 0.5);
      const ring = Math.sqrt(0.35 + (0.65 * (i % 13)) / 12);
      const z = Math.sin(a);
      return { i, a, ring, z };
    }).sort((p, q) => p.z - q.z);
    for (const { i, a, ring, z } of order) {
      const come = easeOut(span(t, T.school + noise(i) * 1.6, T.school + 2.6 + noise(i) * 1.6));
      if (!come) continue;
      const rx = Math.min(W * 0.4, H * 0.45) * (0.35 + 0.65 * ring);
      const v = noise(i + 50) * 2 - 1;
      const pulse = 1 + 0.12 * Math.sin(t * 1.4 + v * 3);
      let x = cx + Math.cos(a) * rx * pulse * Math.sqrt(1 - v * v * 0.96);
      let y = cy + v * H * 0.24 + Math.sin(t * 1.8 + i) * 6;
      x = mix(cx + (i % 2 ? 1 : -1) * W * 0.9, x, come);
      const flee = easeInOut(span(t, T.part + noise(i) * 0.4, T.part + 1.9 + noise(i) * 0.5));
      const home = Math.atan2(y - cy || 1, x - cx);
      // Depois de fugir, ficam de escolta na borda da tela.
      const guard = home + t * 0.16;
      x = mix(x, cx + Math.cos(guard) * W * (0.47 + 0.1 * noise(i + 4)), flee);
      y = mix(y, cy + Math.sin(guard) * H * (0.36 + 0.1 * noise(i + 6)), flee);
      const size = (0.62 + 0.3 * z) * (0.8 + noise(i + 8) * 0.4);
      const sway = Math.sin(t * 9 + i) * 0.25;
      c.save();
      c.translate(x, y);
      c.rotate(-Math.sign(z || 1) * (Math.PI / 2) + sway * 0.6 + (flee ? Math.sin(guard) * 0.5 * flee : 0));
      c.scale(size * (0.72 + 0.28 * Math.cos(t * 9 + i)), size);
      c.globalAlpha = clamp(0.62 + 0.38 * z, 0.35, 1) * come * (1 - span(t, T.leave, T.end - 0.5));
      // Rabinho
      c.fillStyle = '#bfe9ee';
      c.beginPath();
      c.moveTo(0, ch * 0.4);
      c.lineTo(-cw * 0.34, ch * 0.78);
      c.lineTo(cw * 0.34, ch * 0.78);
      c.fill();
      c.drawImage(i % 3 ? faces[(i * 7) % 52]! : back, -cw / 2, -ch / 2, cw, ch);
      c.restore();
    }
  }

  function jelly(x: number, y: number, r: number, t: number, name: string, alpha: number, img: HTMLCanvasElement, color: string) {
    const beat = Math.sin(t * 2.6 + x);
    const w = r * (1 + 0.1 * beat);
    const h = r * (0.95 - 0.1 * beat);
    c.globalCompositeOperation = 'lighter';
    light(img, x, y, r * 5.5, 0.4 * alpha);
    c.strokeStyle = color;
    c.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      c.globalAlpha = 0.5 * alpha;
      c.lineWidth = i % 2 ? 1.5 : 3;
      c.beginPath();
      c.moveTo(x + (i / 3.4) * w, y);
      for (let k = 1; k <= 7; k++) c.lineTo(x + (i / 3.4) * w * (1 - k * 0.05) + Math.sin(t * 2.4 - k * 0.8 + i) * r * 0.045 * k, y + k * r * 0.34);
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    const fill = c.createRadialGradient(x, y - h * 0.6, 2, x, y - h * 0.2, w * 1.15);
    fill.addColorStop(0, '#ffffffd0');
    fill.addColorStop(0.45, color + 'b0');
    fill.addColorStop(1, color + '40');
    c.fillStyle = fill;
    c.globalAlpha = alpha * 0.9;
    c.beginPath();
    c.moveTo(x - w, y);
    c.bezierCurveTo(x - w, y - h * 1.35, x + w, y - h * 1.35, x + w, y);
    for (let i = 0; i < 5; i++) c.quadraticCurveTo(x + w * (1 - i * 0.4 - 0.2), y + r * 0.18, x + w * (1 - (i + 1) * 0.4), y);
    c.fill();
    c.globalAlpha = alpha;
    c.fillStyle = '#eefcff';
    c.font = display(19, 650);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, clamp(x, 60, W - 60), y - h - 16);
  }

  function draw(t: number) {
    begin();
    close(t, T.end);
    c.fillStyle = vertical([[0, '#1a8aa0'], [0.28, '#0c5577'], [0.65, '#072a4c'], [1, '#020b1c']]);
    c.fillRect(0, 0, W, H);
    // Raios de sol entrando na água.
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const top = ((i + 0.5) / 8) * W * 1.3 - W * 0.15 + Math.sin(t * 0.35 + i) * 26;
      const w = W * (0.04 + 0.05 * noise(i));
      const ray = c.createLinearGradient(0, 0, 0, H * 0.85);
      ray.addColorStop(0, `rgba(150,240,255,${0.17 + 0.07 * Math.sin(t * 0.9 + i * 2)})`);
      ray.addColorStop(1, 'rgba(150,240,255,0)');
      c.globalAlpha = 1;
      c.fillStyle = ray;
      c.beginPath();
      c.moveTo(top - w / 2, -5);
      c.lineTo(top + w / 2, -5);
      c.lineTo(top + w * 1.8 - W * 0.16, H * 0.85);
      c.lineTo(top - w * 1.4 - W * 0.16, H * 0.85);
      c.fill();
    }
    for (let i = 0; i < 80; i++) {
      const y = (noise(i + 2) * H + t * (6 + noise(i) * 14)) % H;
      light(lights.white, noise(i + 1) * W + Math.sin(t * 0.6 + i) * 10, y, 3 + noise(i + 5) * 5, 0.35);
    }
    // Bolhas
    c.strokeStyle = '#c9fbff';
    c.lineWidth = 1.3;
    for (let i = 0; i < 46; i++) {
      const burst = i >= 18;
      if (burst && t < T.part) continue;
      const age = burst ? t - T.part - noise(i) * 2.6 : t + noise(i) * 8;
      const k = burst ? age / 3.4 : (age * 0.13) % 1;
      if (k < 0 || k > 1) continue;
      const r = (2 + noise(i + 6) * 7) * (0.7 + k * 0.5);
      c.globalAlpha = 0.6 * Math.sin(Math.PI * k);
      c.beginPath();
      c.arc(noise(i + 7) * W + Math.sin(t * 3 + i) * 7, H * (1.05 - k * 1.1), r, 0, TAU);
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';

    school(t);

    // Cada um que saiu vira uma água-viva e sobe embora.
    losers.forEach((l, i) => {
      const n = losers.length;
      const age = t - T.jelly - (i / n) * 2.8;
      if (age < 0) return;
      const lane = n === 1 ? 0.5 : 0.17 + 0.66 * (((i * 2) % n) / Math.max(1, n - 1));
      const r = clamp(Math.min(W, H) * 0.07, 24, 44);
      const y = H * 1.1 - age * H * 0.17 - Math.sin(age * 2.6) * 7;
      const [img, color] = ([[lights.pink, '#ff9ad5'], [lights.violet, '#b69cff'], [lights.aqua, '#7ff5e6'], [lights.gold, '#ffe08a']] as const)[i % 4]!;
      jelly(W * lane + Math.sin(t * 0.8 + i) * 12, y, r, t, l.name, span(age, 0, 0.5) * (1 - span(t, T.name - 1.6, T.name - 0.5)), img, color);
    });

    // A sombra chega antes.
    c.globalAlpha = 0.3 * Math.sin(Math.PI * span(t, T.part - 1, T.name));
    c.fillStyle = '#01101f';
    c.fillRect(0, 0, W, H);
    whale(t);
    c.globalCompositeOperation = 'lighter';
    light(lights.aqua, cx, cy, far * 1.2, 0.4 * Math.sin(Math.PI * span(t, T.name - 0.1, T.name + 1.3)));
    c.globalCompositeOperation = 'source-over';
    caption(Math.min(H * 0.8, cy + fat * 1.25 + 46), span(t, T.name + 1.2, T.name + 1.9) * (1 - span(t, T.leave - 0.3, T.leave + 0.5)), '#eafffb');
  }

  function sound(audio: AudioContext) {
    const { tone, wind, key, chord, stop } = synth(audio);
    for (let i = 0; i < 7; i++) wind(i * 2.7, 2.7, 0.11, 260, 160);
    chord(0.1, [-24, -12, -5, 2], 0.09, 8, 'sine', 2);
    for (let i = 0; i < 34; i++) {
      const at = 0.5 + noise(i) * 17;
      tone(at, 420 + noise(i + 3) * 500, 0.045, 0.13, 'sine', 900 + noise(i + 3) * 900);
    }
    [0, 7, 4, 11, 9, 7, 14, 12, 11, 7].forEach((n, i) => tone(T.school + 0.5 + i * 0.55, key(n + 12), 0.1, 1.8, 'sine', undefined, 0.02));
    losers.forEach((_, i) => tone(T.jelly + (i / losers.length) * 2.8, key(19 - i * 2), 0.11, 1.4, 'triangle', key(24 - i * 2), 0.06));
    // O canto: longo, grave, escorregando de nota em nota.
    const call = (at: number, from: number, to: number, dur: number, gain: number) => {
      tone(at, from, gain, dur, 'sine', to, 0.35);
      tone(at, from * 2.005, gain * 0.45, dur, 'triangle', to * 2.005, 0.4);
      tone(at + 0.45, from, gain * 0.3, dur, 'sine', to, 0.4);
      tone(at + 0.9, from, gain * 0.15, dur, 'sine', to, 0.4);
    };
    tone(T.part - 0.7, 42, 0.6, 3.6, 'sine', 55, 1);
    wind(T.part, 2, 0.35, 300, 1400, true);
    call(T.whale + 0.9, 130, 196, 1.6, 0.34);
    call(T.whale + 2.6, 220, 147, 1.2, 0.3);
    chord(T.name, [-24, -12, -5, 0, 4, 11], 0.1, 6, 'triangle', 0.5);
    chord(T.name + 2.8, [-19, -7, 0, 5, 9, 16], 0.09, 4, 'triangle', 0.5);
    for (let i = 0; i < 30; i++) tone(T.name - 0.1 + i * 0.045, key([12, 16, 19, 23, 26][i % 5]! + 12 * Math.floor(i / 15)), 0.07, 1.3);
    call(T.name + 1.4, 196, 330, 1.9, 0.26);
    call(T.name + 3.6, 330, 220, 1.5, 0.22);
    call(T.go + 0.4, 262, 131, 2.2, 0.22);
    return stop;
  }

  return { end: T.end, draw, sound };
};
