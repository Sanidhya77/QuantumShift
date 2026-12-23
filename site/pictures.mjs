// Small moving pictures on Home: the three made-up apps, who signs the logins, what the check touches, and the last strip.
import { COL, clamp, ease, mix, play, rgb, still } from './motion.mjs';
import { app, chance, grey, ink, path, slab, smooth, stream, view } from './iso.mjs';

const blinkAt = t => own => still() ? 0.4 : 0.5 + 0.5 * Math.sin(t * (1 + own * 2) + own * 40);
const font = (x, size) => { x.font = '600 ' + size + 'px Archivo, sans-serif'; x.textAlign = 'center'; };
// Follows a value a little in every frame. Without motion it arrives at once.
const toward = (now, goal, speed = 0.1) => still() ? goal : now + (goal - now) * speed;
// How far a picture has moved up the window: 0 at the bottom edge, 1 at the top edge.
const place = canvas => { const box = canvas.getBoundingClientRect(); return clamp(1 - (box.top + box.height / 2) / innerHeight); };

const rsaSmall = slab([2, 1, 2], -1.1, 3, 0), pqSmall = slab([2, 2, 2], 1.3, 3, 0);
const small = { x: 0, z: 0, half: 2 };

/* One made-up app at one stage: today, new key added, switched. Scrolling down sends the logins forward, scrolling up sends them back. */
export function madeUp(canvas, kind, get) {
  let stage = get(), since = -9, rsa = 1, pq = 0, bad = 0, scroll = scrollY;
  const picture = play(canvas, (x, w, h, t) => {
    if (get() !== stage) { since = stage === 0 || get() === 0 ? t : -9; stage = get(); }
    const age = still() ? 9 : t - since, landed = stage > 0 && age > 0.75;
    scroll = toward(scroll, scrollY, 0.2);
    rsa = toward(rsa, kind === 'rejects' && landed ? 0 : kind === 'both' && stage === 2 ? 0.45 : 1);
    pq = toward(pq, kind === 'both' && stage ? 1 : 0, 0.07);
    bad = toward(bad, kind === 'rejects' && landed ? 1 : 0, 0.14);
    const unit = Math.min(w / 10, h / 8.6), v = view(x, w * 0.6, h * 0.63, unit, 0.72 + (place(canvas) - 0.5) * 0.7, 0.56, -0.56);
    const color = mix(COL.pq, COL.no, bad * 0.8), size = 0.94;
    x.lineWidth = 1.25;
    v.line([-8.4, 0, 0], [-2.8, 0, 0], path, 0.5, [2, 5]);
    app(v, { ...small, color, blink: blinkAt(t) });
    for (const c of rsaSmall) {
      const gone = kind === 'rejects' ? clamp((1 - rsa) * 1.6 - c.far * 0.6) : 0;
      v.cube(c.x + c.side * 5 * gone, c.y + 3 * gone * c.lift - 4 * gone * gone, c.z + (c.far - 0.5) * 4 * gone, size * (1 - gone), mix(COL.rsa, COL.no, gone), (0.55 + 0.4 * c.tone) * (kind === 'both' ? 0.35 + 0.65 * (rsa - 0.45) / 0.55 : 1 - gone));
    }
    // The new key arrives. One app keeps it, one lets it pass, and one throws everything away.
    if (kind === 'both') for (const c of pqSmall) {
      const k = smooth(c.far * 0.4, c.far * 0.4 + 0.6, pq), away = 1 - k;
      v.cube(c.x + c.side * 5 * away, c.y + (3 + 4 * c.lift) * away, c.z, size * k, COL.pq, (0.5 + 0.45 * c.tone) * k);
    } else if (stage > 0 && age < 2.2) for (const c of pqSmall) {
      const fall = ease(age / 0.75), out = kind === 'skips' ? clamp((age - 0.75) / 1.2) : 0, burst = kind === 'rejects' ? clamp((age - 0.75) / 0.8) : 0;
      v.cube(c.x + out * 7 + c.side * 7 * burst, c.y + 1.4 + 5 * (1 - fall) + out * 1.5 + burst * (4 * c.lift - 6 * burst), c.z - out * 5 + (c.far - 0.5) * 6 * burst, size * (1 - burst), mix(COL.pq, COL.no, clamp(burst * 5)), (0.5 + 0.45 * c.tone) * fall * (1 - out) * (1 - burst));
    }
    stream(v, { from: -8.4, door: -2, z: 0, clock: still() ? 5.4 : t * 0.9 + scroll * 0.008 + { both: 0, skips: 0.3, rejects: 0.6 }[kind], every: 1.05, travel: 1.8, inside: 2, size: 0.72, color: stage === 2 ? COL.pq : COL.rsa, passes: kind === 'both' || (kind === 'skips' && stage < 2) || (kind === 'rejects' && !landed) });
    v.paint();
  }, 0);
  return picture;
}

const machine = slab([3, 3, 3], 0, 0.1, 0);
/* Who signs the logins. The dashed line goes around everything that you run yourself. */
export function signer(canvas, get) {
  let left = get() === 1 ? 1 : 0, unsure = get() === 2 ? 1 : 0, yours = left, scroll = scrollY;
  return play(canvas, (x, w, h, t) => {
    const who = get();
    left = toward(left, who === 1 ? 1 : 0, 0.08);
    unsure = toward(unsure, who === 2 ? 1 : 0, 0.1);
    yours = toward(yours, who === 1 ? 1 : who === 2 ? 0.5 : 0, 0.1);
    scroll = toward(scroll, scrollY, 0.2);
    const unit = Math.min(w / 27, h / 17), v = view(x, w * 0.5, h * 0.55, unit, 0.72 + (place(canvas) - 0.5) * 0.4, 0.56, -0.56), tight = w < 460;
    const edge = -1.2 - 11.6 * left, own = mix(COL.pq, ink, 0.1);
    x.lineWidth = 1.4;
    v.line([-6, 0, 0], [3, 0, 0], path, 0.55, [3, 6]);
    const fence = [[edge, -5], [11.5, -5], [11.5, 5], [edge, 5]].map(([X, Z]) => [X, -0.5, Z]);
    fence.forEach((corner, i) => v.line(corner, fence[(i + 1) % 4], own, 0.75, [6, 6], still() ? 0 : -t * 9));
    app(v, { x: 6.5, z: 0, half: 3, color: COL.pq, blink: blinkAt(t) });
    const color = mix(grey, COL.pq, yours), flick = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.2);
    for (const c of machine) v.cube(-8 + c.x, c.y, c.z, 0.92, color, (0.35 + 0.5 * c.tone) * (1 - unsure * (0.35 + 0.45 * (c.far < flick ? 1 : 0))));
    // The signing key sits on top of the machine.
    for (const c of slab([2, 1, 2], -8, 4.1, 0)) v.cube(c.x, c.y + (still() ? 0 : Math.sin(t * 1.4) * 0.16), c.z, 0.86, COL.rsa, (0.6 + 0.35 * c.tone) * (1 - unsure * 0.75));
    stream(v, { from: -5.8, door: 3.5, z: 0, clock: still() ? 5.2 : t + scroll * 0.006, every: 1, travel: 2.2, inside: 3, size: 0.76, color: COL.rsa, passes: true, light: 1 - unsure * 0.45 });
    v.paint();
    font(x, tight ? 12 : 14);
    v.label(['Your provider', 'Your server', 'Who signs?'][who], [-8, 6.4, 0], who === 1 ? COL.pq : ink, 1, w);
    v.label('Your app', [7, 5, -1], ink, 1, w);
    v.label('You run this', [8.4, -2.4, 6], COL.pq, 0.95, w);
  }, 0);
}

const tool = slab([3, 3, 3], -7, 0.1, 0), spareRsa = slab([2, 1, 2], -8.2, 4.6, 0), sparePq = slab([2, 2, 2], -5.6, 4.4, 0);
/* What the check touches. One part is bright at a time: 0 keys, 1 live app, 2 network, 3 result. */
export function reach(canvas, get) {
  const bright = [1, 0, 0, 0];
  let scroll = scrollY;
  return play(canvas, (x, w, h, t) => {
    const which = get();
    bright.forEach((value, i) => { bright[i] = toward(value, i === which ? 1 : 0); });
    const [keys, live, network, result] = bright;
    scroll = toward(scroll, scrollY, 0.2);
    const unit = Math.min(w / 26, h / 22.5), v = view(x, w * 0.46, h * 0.66, unit, 0.72 + (place(canvas) - 0.5) * 0.35, 0.56, -0.56);
    x.lineWidth = 1.4;
    v.line([-5, 0, 0], [2, 0, 0], path, 0.5 + 0.4 * network, [3, 6]);
    const fence = [[-11, -5], [9.5, -5], [9.5, 7], [-11, 7]].map(([X, Z]) => [X, -0.5, Z]);
    fence.forEach((corner, i) => v.line(corner, fence[(i + 1) % 4], mix(grey, COL.pq, network), 0.55 + 0.45 * network, [6, 6], still() ? 0 : -t * (4 + 22 * network)));
    // The live app stands outside, and nothing reaches it.
    app(v, { x: 9, z: -13.5, half: 3, color: mix(grey, ink, live), light: 0.4 + 0.6 * live, blink: blinkAt(t) });
    for (const c of tool) v.cube(c.x, c.y, c.z, 0.92, COL.pq, (0.3 + 0.45 * c.tone) * (0.75 + 0.35 * keys));
    // Throwaway keys: made for a run, then gone.
    const life = still() ? 0.5 : (t * 0.22) % 1, whole = smooth(0, 0.28, life) * (1 - smooth(0.72, 1, life));
    for (const [part, color] of [[spareRsa, COL.rsa], [sparePq, COL.pq]]) for (const c of part) {
      const k = clamp(whole * 1.5 - c.far * 0.5), away = 1 - k;
      v.cube(c.x + c.side * 4 * away, c.y + (life < 0.5 ? -2 : 4) * away * (0.4 + c.lift), c.z + (c.far - 0.5) * 3 * away, 0.86 * k, color, (0.4 + 0.3 * c.tone + 0.3 * keys) * k);
    }
    app(v, { x: 5, z: 0, half: 3, color: grey, light: 0.75 + 0.4 * Math.max(network, result), blink: blinkAt(t) });
    stream(v, { from: -4.8, door: 2, z: 0, clock: still() ? 5.2 : t * (0.8 + 0.3 * network) + scroll * 0.006, every: 1, travel: 2, inside: 3, size: 0.74, color: j => ((j % 6) + 6) % 6 === 2 ? COL.pq : COL.rsa, passes: true, light: 0.6 + 0.4 * network });
    for (let i = 0; i < 6; i++) {
      const k = 0.25 + 0.75 * smooth(i * 0.1, i * 0.1 + 0.5, result);
      for (let y = 0; y < 3; y++) v.cube(1.4 + i * 1.4, y - 0.3, 5, 0.9 * k, mix(grey, COL.ok, result), (0.25 + 0.2 * y) * (0.4 + 0.8 * result) * k);
    }
    v.paint();
    font(x, w < 460 ? 12 : 14);
    v.label('Throwaway keys', [-7, 8, 0], COL.rsa, 0.35 + 0.65 * keys, w);
    v.label('QuantumShift', [-7.6, -1.5, 3], COL.pq, 1, w);
    v.label('Test copy', [6.5, 4.8, -1], ink, 1, w);
    v.label('Your live app', [9, 4.6, -13.5], ink, 0.45 + 0.55 * live, w);
    v.label('This computer', [0, -2.4, 8.4], mix(grey, COL.pq, network), 0.7 + 0.3 * network, w);
  }, 0);
}

/* The last strip of the page is built from squares as it comes up, and taken apart again on the way back. */
export function edge(canvas, color = COL.pq) {
  let grown = 0;
  return play(canvas, (x, w, h) => {
    const step = Math.max(16, Math.round(w / 64)), rows = Math.ceil(h / step), box = canvas.getBoundingClientRect();
    grown = still() ? 1 : toward(grown, clamp((innerHeight - box.bottom + 40) / (innerHeight * 0.42)), 0.2);
    for (let r = 0; r < rows; r++) for (let c = 0; c * step < w; c++) {
      const i = r * 131 + c, k = clamp((grown * 1.25 - (r + chance(i, 2) * 1.6) / (rows + 1)) * 4), size = step * k;
      if (k < 0.05 || chance(i, 6) > 1.12 - r / rows * 0.75) continue;
      x.fillStyle = rgb(color, 0.35 + 0.65 * k * (chance(i, 4) > r / rows * 0.8 ? 1 : 0.5));
      x.fillRect(c * step + (step - size) / 2, h - (r + 1) * step + (step - size) / 2, size + 0.5, size + 0.5);
    }
  }, 0);
}
