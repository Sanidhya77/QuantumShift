// Flat squares: a screen that fills up with them, words that are made of them, and buttons that turn over in them.
import { COL, clamp, play, rgb, still } from './motion.mjs';
import { chance } from './iso.mjs';

/* A whole screen of violet squares that comes in from below and leaves upwards. get() gives how far both have come. */
export function flood(canvas, get) {
  let shown = null;
  return play(canvas, (x, w, h) => {
    const goal = still() ? [1, 0] : get(), size = Math.max(30, Math.round(w / 44)), columns = Math.ceil(w / size), rows = Math.ceil(h / size);
    shown = shown && !still() ? shown.map((value, i) => value + (goal[i] - value) * 0.16) : goal;
    const [full, gone] = shown;
    if (full > 0.999 && gone < 0.001) { x.fillStyle = rgb(COL.pq, 1); x.fillRect(0, 0, w, h); return; }
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const i = r * 61 + c, low = 1 - r / rows, mine = chance(i, 3);
      const grow = clamp((full * 1.7 - low * 0.85 - mine * 0.5) * 5), leave = clamp((gone * 1.7 - low * 0.85 - mine * 0.5) * 5), k = grow * (1 - leave);
      if (k < 0.03) continue;
      const side = size * k + (k > 0.98 ? 0.6 : 0);
      // Fresh squares are darker for a moment, like the strip at the end of the page.
      x.fillStyle = rgb(COL.pq, k > 0.98 ? 1 : mine > 0.5 ? 0.62 : 0.9);
      x.fillRect(c * size + (size - side) / 2, r * size + (size - side) / 2, side, side);
    }
  }, 0, true);
}

/* A word made of small squares. It comes together when get() goes to 1. crumble() lets its end break away, and turned() gives how much of it has
   changed from the colour `from` to its own colour. The pointer pushes the squares. */
export function word(canvas, text, { color, ground = null, crumble = () => 0, from = color, turned = () => 1, get = () => 1, cell = 26, stretch = 'expanded' }) {
  let squares = [], made = '', grown = still() ? get() : 0, size = 6;
  const pointer = { x: -999, y: -999, on: 0, goal: 0 }, host = canvas.parentElement;
  const move = event => { const box = canvas.getBoundingClientRect(); pointer.x = event.clientX - box.left; pointer.y = event.clientY - box.top; pointer.goal = event.pointerType === 'mouse' ? 1 : 0; };
  const leave = () => { pointer.goal = 0; };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  function make(w, h) {
    const probe = document.createElement('canvas'), pen = probe.getContext('2d', { willReadFrequently: true });
    const font = value => { pen.font = '700 ' + value + 'px Archivo, sans-serif'; if ('fontStretch' in pen) pen.fontStretch = stretch; };
    font(100);
    const measure = pen.measureText(text), high = Math.min(h / 0.98, w / measure.width * 100);
    size = Math.max(2.5, high / cell);
    probe.width = Math.ceil(w / size);
    probe.height = Math.ceil(h / size);
    font(high / size);
    pen.textBaseline = 'alphabetic';
    pen.fillText(text, 0, probe.height * 0.77);
    const { data } = pen.getImageData(0, 0, probe.width, probe.height);
    squares = [];
    for (let r = 0; r < probe.height; r++) for (let c = 0; c < probe.width; c++) {
      const i = r * probe.width + c;
      if (data[i * 4 + 3] > 120) squares.push({ x: c * size, y: r * size, a: chance(i, 1), b: chance(i, 2), c: chance(i, 3), along: c * size / Math.min(w, measure.width * high / 100), push: 0, loose: 0 });
    }
  }
  const drawing = play(canvas, (x, w, h, t) => {
    const key = w + ' ' + h + ' ' + document.fonts.status;
    if (key !== made) { made = key; make(w, h); }
    grown = still() ? 1 : grown + (get() - grown) * 0.14;
    pointer.on += (pointer.goal - pointer.on) * 0.1;
    const time = still() ? 0.35 : t * 0.22, broken = crumble(), fresh = turned(), paint = (color2, k) => ground ? 'rgb(' + color2.map((v, i) => Math.round(v * k + ground[i] * (1 - k))).join(',') + ')' : rgb(color2, k), solid = paint(color, 1), old = paint(from, 1), reach = Math.min(h * 0.55, 110);
    for (const s of squares) {
      const k = 1 - Math.pow(1 - clamp(grown * 2 - s.along * 0.5 - s.a * 0.5), 3);
      if (k < 0.02) continue;
      let X = s.x + (s.a - 0.5) * 260 * (1 - k), Y = s.y + (0.4 + s.b) * h * 0.9 * (1 - k), side = size * (0.4 + 0.6 * k) + (k > 0.99 ? 0.4 : 0), fill = k > 0.99 ? solid : paint(color, k);
      const own = s.along * 0.8 + s.b * 0.2 < fresh * 1.02 ? color : from;
      if (k > 0.99) fill = own === color ? solid : old;
      const goal = broken * k * clamp((s.along - 0.38) / 0.62) > s.c ? 1 : 0;
      s.loose = still() ? goal : s.loose + (goal - s.loose) * 0.09;
      if (s.loose > 0.02) {
        const fall = (time + s.b) % 1, l = s.loose;
        x.fillStyle = paint(own, 0.16 * l);
        x.fillRect(X, Y, size * 0.86, size * 0.86);
        X += (20 + 110 * s.a) * fall * l; Y += ((s.b - 0.3) * 40 * fall + 120 * fall * fall) * l; side *= 1 - fall * l; fill = paint(own, 1 - fall * 0.5 * l);
      }
      const dx = X - pointer.x, dy = Y - pointer.y, close = Math.exp(-(dx * dx + dy * dy) / (reach * reach) * 2.2) * pointer.on;
      s.push += (close - s.push) * (close > s.push ? 0.3 : 0.07);
      if (s.push > 0.01) { const far = Math.hypot(dx, dy) || 1; X += dx / far * s.push * reach * (0.5 + 0.7 * s.a); Y += dy / far * s.push * reach * (0.5 + 0.7 * s.b); side *= 1 - 0.35 * s.push; }
      x.fillStyle = fill;
      x.fillRect(X, Y, side, side);
    }
  }, 0, true);
  document.fonts.ready.then(() => { made = ''; drawing.redraw(); });
  return { ...drawing, stop() { drawing.stop(); host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); } };
}

/* Under the pointer, a button turns over square by square, starting where the pointer came in. */
export function buttons(root) {
  root.addEventListener('pointerover', event => {
    const button = event.target.closest?.('.button');
    if (!button || event.pointerType !== 'mouse' || button.contains(event.relatedTarget) || still()) return;
    button.querySelector('canvas')?.remove();
    const canvas = document.createElement('canvas'), box = button.getBoundingClientRect(), w = box.width, h = box.height, x = canvas.getContext('2d'), size = h / 6;
    const from = [event.clientX - box.left, event.clientY - box.top], far = Math.hypot(Math.max(from[0], w - from[0]), h), begin = performance.now();
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = w * 1.5;
    canvas.height = h * 1.5;
    x.scale(1.5, 1.5);
    x.fillStyle = getComputedStyle(button).getPropertyValue('--over');
    button.prepend(canvas);
    let left = 0;
    button.addEventListener('pointerleave', () => { left = performance.now(); requestAnimationFrame(draw); }, { once: true });
    const draw = now => {
      if (!canvas.isConnected) return;
      const age = (now - begin) / 420, back = left ? (now - left) / 360 : 0;
      x.clearRect(0, 0, w, h);
      for (let r = 0; r < 6; r++) for (let c = 0; c * size < w; c++) {
        const d = Math.hypot(c * size - from[0], r * size - from[1]) / far * 0.65 + chance(r * 97 + c, 5) * 0.35;
        const k = clamp((age * 1.35 - d) * 4) * (1 - clamp((back * 1.35 - d) * 4)), side = size * k + (k > 0.98 ? 0.5 : 0);
        if (k > 0.02) x.fillRect(c * size + (size - side) / 2, r * size + (size - side) / 2, side, side);
      }
      if (back > 1.1) canvas.remove();
      else if (left || age < 1.1) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  });
}
