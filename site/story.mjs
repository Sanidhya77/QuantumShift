// "The lockout nobody sees coming": a scene that follows the reader through six steps.
// Everything is built from small cubes. Time moves the logins, and scrolling moves the story.
import { COL, clamp, mix, play, still } from './motion.mjs';
import { chance, grey, ink, path, slab, smooth, stream, view } from './iso.mjs';

// Where things stand. The two axes run to the right and up, and to the right and down.
const app = { x: 3, z: 3, half: 5 };
const list = { rsa: { x: 0, z: -13 }, pq: { x: 7, z: -13 } };
const door = app.x - app.half, road = -17;

const rsaKey = slab([4, 2, 4], list.rsa.x, 0.5, list.rsa.z), pqKey = slab([5, 5, 5], list.pq.x, 0.5, list.pq.z);
const memory = slab([4, 2, 4], app.x, 4, app.z), copyRsa = slab([3, 1, 3], 0, 0, 0), copyPq = slab([3, 3, 3], 0, 0, 0);
const wall = [];
for (let i = -5; i <= 5; i++) {
  wall.push([app.x + i, 0, app.z - 5], [app.x + i, 0, app.z + 5]);
  if (Math.abs(i) < 5) { wall.push([app.x + 5, 0, app.z + i]); if (Math.abs(i) > 1) wall.push([door, 0, app.z + i]); }
}
for (const side of [-2, 2]) for (let y = 1; y < 4; y++) wall.push([door, y, app.z + side]);
const lights = [];
for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) lights.push([app.x + x, app.z + z, (z + 4) / 8, chance(lights.length, 11)]);
const outcomes = ['ok', 'no', 'no', 'ok', 'un', 'un'];

// What is true at one point of the story. 0 to 6, one unit for each step.
export function moment(p) {
  const down = p >= 3.12 && p < 3.75;
  return {
    added: smooth(1.1, 1.55, p),
    firstFetch: smooth(2.08, 2.45, p), firstRefusal: smooth(2.45, 2.8, p),
    dark: Math.min(smooth(3.1, 3.35, p), 1 - smooth(3.55, 3.8, p)),
    remembered: 1 - smooth(3.15, 3.5, p),
    secondFetch: smooth(3.95, 4.18, p), secondRefusal: smooth(4.18, 4.4, p),
    lets: p < 3.12, down, testing: smooth(5.02, 5.16, p), results: clamp((p - 5.14) / 0.26) * 6
  };
}

export function story(canvas, progress) {
  let shown = progress(), turnX = 0, turnY = 0, aimX = 0, aimY = 0;
  const host = canvas.parentElement;
  const move = event => { const box = host.getBoundingClientRect(); aimX = (event.clientX - box.left) / box.width - 0.5; aimY = (event.clientY - box.top) / box.height - 0.5; };
  const leave = () => { aimX = aimY = 0; };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);

  const drawing = play(canvas, (x, w, h, t) => {
    const quiet = still(), target = progress();
    shown = quiet || Math.abs(target - shown) > 2.5 ? target : shown + (target - shown) * 0.13;
    turnX += (aimX - turnX) * 0.06;
    turnY += (aimY - turnY) * 0.06;
    const now = moment(shown);
    const angle = 0.72 + (quiet ? 0 : Math.sin(t * 0.25) * 0.05 + (shown - 3) * 0.045) + turnX * 0.3, tilt = 0.56 + turnY * 0.16;
    const unit = Math.min(w / 29, h / 25), v = view(x, w * 0.5 - unit * 0.6, h * 0.5 + unit * (w < 480 ? 4 : 2.2), unit, angle, tilt, -0.56);
    const { cube, line } = v;

    // The road to the door, and the line that the app reads the key list through.
    x.lineWidth = 1.5;
    line([road, 0, app.z], [door - 0.8, 0, app.z], path, 0.55, [3, 7]);
    line([app.x, 0, list.rsa.z + 3.5], [app.x, 0, app.z - 6], path, 0.55, [3, 7]);

    // The app: a low wall, a door and a floor of small lights that go out when it restarts.
    const shell = mix(COL.pq, grey, now.testing * 0.75), trouble = !now.lets && !now.down && shown < 5.05 ? 1 : 0;
    for (const [X, Y, Z] of wall) cube(X, Y, Z, 0.9, mix(shell, COL.no, trouble * 0.8), (Y ? 0.75 : 0.5) * (1 - now.dark * 0.72));
    for (const [X, Z, row, own] of lights) {
      const off = clamp((now.dark * 1.5 - row) * 4), blink = quiet ? 0.4 : 0.5 + 0.5 * Math.sin(t * (1 + own * 2) + own * 40);
      cube(X, -0.3, Z, 0.42, mix(shell, COL.no, trouble), (0.16 + 0.26 * blink) * (1 - off));
    }

    // The key list, and the quantum-safe key that joins it.
    for (const c of rsaKey) cube(c.x, c.y, c.z, 0.92, COL.rsa, 0.45 + 0.5 * c.tone);
    const wave = quiet ? -9 : (t * 0.45) % 2.4;
    for (const c of pqKey) {
      const k = smooth(c.far * 0.5, c.far * 0.5 + 0.5, now.added), away = 1 - k;
      cube(c.x + c.side * 9 * away, c.y + (4 + c.lift * 9) * away, c.z + (c.far - 0.5) * 8 * away, 0.92 * k, COL.pq, (0.34 + 0.44 * c.tone + 0.4 * Math.exp(-Math.pow((c.y / 5 - wave) / 0.16, 2))) * k);
    }

    // What the app remembers.
    const kept = now.remembered;
    for (const c of memory) {
      const gone = clamp((1 - kept) * 1.7 - c.far * 0.7);
      cube(c.x + c.side * 2 * gone, c.y - gone * 3 * c.lift, c.z, 0.92 * (1 - gone), COL.rsa, (0.5 + 0.45 * c.tone) * (1 - gone));
    }

    // The app fetches the list twice. Both times it meets the new key and throws everything away.
    for (const [fetched, refused] of [[now.firstFetch, now.firstRefusal], [now.secondFetch, now.secondRefusal]]) {
      if (fetched <= 0 || refused >= 1) continue;
      const Z = list.rsa.z + 4 + (app.z - 6.5 - list.rsa.z - 4) * fetched, fly = refused * refused;
      for (const [part, color, shift] of [[copyRsa, COL.rsa, -2.2], [copyPq, COL.pq, 1.6]]) for (const c of part) {
        const burst = refused > 0 ? 1 : 0;
        cube(app.x + shift + c.x * (1 + fly * 2.4) + c.side * 7 * refused, 0.6 + c.y + burst * (refused * 6 * c.lift - fly * 7), Z + c.z * (1 + fly) - refused * 5 * c.far, 0.86 * (1 - fly), mix(color, COL.no, refused > 0 ? clamp(refused * 5) : 0), 0.9 * (1 - fly));
      }
    }

    // Logins on the road. They glow green inside, or break at the door.
    stream(v, { from: road, door, z: app.z, clock: quiet ? 5.1 : t + shown * 4, color: j => now.testing > 0.5 && ((j % 6) + 6) % 6 === 2 ? COL.pq : COL.rsa, passes: now.lets });

    // Six results stand in front of the test copy, in the order of the real check.
    outcomes.forEach((name, i) => {
      const k = smooth(i, i + 1, now.results);
      for (let y = 0; y < 3; y++) cube(app.x - 4 + i * 1.6, y - 0.1, app.z + 8.4, 1.02 * k, COL[name], (0.55 + y * 0.2) * k);
    });

    // The frame around the memory shows when it is empty.
    const [bx, by, bz, half, high] = [app.x, 3.4, app.z, 2.5, 2.2], corner = (a, b, c) => [bx + a * half, by + b * high, bz + c * half];
    const frame = mix(COL.rsa, COL.no, 1 - kept), faint = (0.3 + 0.45 * (1 - kept)) * (1 - now.dark * 0.5);
    x.lineWidth = 1.25;
    for (const [a, b] of [[[-1, 0, -1], [1, 0, -1]], [[1, 0, -1], [1, 0, 1]], [[1, 0, -1], [1, 1, -1]]]) line(corner(...a), corner(...b), frame, faint, [4, 5]);

    v.paint();
    for (const [a, b] of [[[-1, 0, -1], [-1, 0, 1]], [[-1, 0, 1], [1, 0, 1]], [[-1, 0, -1], [-1, 1, -1]], [[-1, 0, 1], [-1, 1, 1]], [[1, 0, 1], [1, 1, 1]], [[-1, 1, -1], [1, 1, -1]], [[1, 1, -1], [1, 1, 1]], [[1, 1, 1], [-1, 1, 1]], [[-1, 1, 1], [-1, 1, -1]]]) line(corner(...a), corner(...b), frame, faint, [4, 5]);

    // Names, so that nobody has to guess what the blocks are.
    const small = w < 480;
    x.font = '600 ' + (small ? 12 : 14) + 'px Archivo, sans-serif';
    x.textAlign = 'center';
    const label = (text, at, color, light = 1) => v.label(text, at, color, light, w);
    label('Key list', [list.rsa.x - 0.5, 4, list.rsa.z], ink);
    label('Quantum-safe key', [list.pq.x + 0.5, 7.4, list.pq.z], COL.pq, now.added);
    label('Your app', [app.x + 3.2, 0, app.z + 9.4], ink, 1 - clamp(now.testing * 2));
    label('Test copy of your app', [app.x + 1, -1.8, app.z + 10.4], ink, clamp(now.testing * 2 - 1));
    label(kept > 0.5 ? 'Remembers the RSA key' : 'Remembers nothing', [app.x, 8.3, app.z], mix(COL.rsa, COL.no, 1 - kept), now.dark > 0.3 ? 0.35 : 1);
    label(now.testing > 0.5 ? 'Six test logins' : 'People logging in', [road + 5, -2.4, app.z], ink);
  }, 0);
  return { ...drawing, stop() { drawing.stop(); host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); } };
}

// Reads how far the reader is: 2.5 means half way through the third step.
// Also tells the page how far each step has come in and gone out, so that the words move both ways with the scroll.
export function follow(steps, onStep, onMove) {
  const narrow = matchMedia('(max-width: 900px)');
  let current = -1;
  const progress = () => {
    const at = innerHeight * (narrow.matches ? 0.74 : 0.5);
    let p = 0;
    steps.forEach((step, i) => { const box = step.getBoundingClientRect(); if (box.top <= at) p = i + clamp((at - box.top) / box.height, 0, 0.999); });
    // Without motion, each step shows its most telling picture.
    return still() ? Math.floor(p) + [0.95, 0.95, 0.6, 0.45, 0.95, 0.95][Math.floor(p)] : p;
  };
  const check = () => {
    // The place where a step stays while its scene plays. It lets the whole step pass before it fades.
    const p = progress(), step = Math.floor(p), first = steps[0].firstElementChild, late = narrow.matches ? 0.4 : 0, top = parseFloat(getComputedStyle(first).top) - 8;
    for (const node of steps) {
      const box = node.firstElementChild.getBoundingClientRect(), quiet = still();
      node.style.setProperty('--in', quiet ? 1.5 : clamp((innerHeight * 0.98 - box.top) / (innerHeight * 0.42), 0, 1.5).toFixed(3));
      node.style.setProperty('--out', quiet ? 0 : clamp(((top - box.top) / box.height - late) / (0.75 - late * 0.6)).toFixed(3));
    }
    onMove(p / steps.length);
    if (step !== current) { current = step; onStep(step); }
  };
  addEventListener('scroll', check, { passive: true });
  addEventListener('resize', check);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', check);
  check();
  return progress;
}
