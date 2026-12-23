// "The lockout nobody sees coming": a scene that follows the reader through six steps.
// Everything is built from small cubes. Time moves the logins, and scrolling moves the story.
import { COL, clamp, mix, play, rgb, still } from './motion.mjs';

const smooth = (from, to, v) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k); };
const chance = (i, seed) => { const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); };

// Where things stand. The two axes run to the right and up, and to the right and down.
const app = { x: 3, z: 3, half: 5 };
const list = { rsa: { x: 0, z: -13 }, pq: { x: 7, z: -13 } };
const door = app.x - app.half, road = -17, travel = 2.6, every = 0.86;

function slab([nx, ny, nz], cx, cy, cz) {
  const cubes = [];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const i = cubes.length;
    cubes.push({ i, x: cx + x - (nx - 1) / 2, y: cy + y, z: cz + z - (nz - 1) / 2, tone: 0.5 + 0.5 * chance(i, 3), far: chance(i, 5), side: chance(i, 7) - 0.5, lift: chance(i, 9) });
  }
  return cubes;
}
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
    const angle = 0.72 + (quiet ? 0 : Math.sin(t * 0.25) * 0.05) + turnX * 0.3, tilt = 0.56 + turnY * 0.16;
    const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
    const unit = Math.min(w / 29, h / 25), ox = w * 0.5 - unit * 0.6, oy = h * 0.5 + unit * (w < 480 ? 4 : 2.2);
    const flat = (X, Y, Z) => { const a = X * ca + Z * sa, b = -X * sa + Z * ca; return [ox + a * unit, oy - (Y * ct - b * st) * unit, Y * st + b * ct]; };

    const cubes = [];
    const cube = (X, Y, Z, size, color, light) => { if (light > 0.02 && size > 0.02) cubes.push([...flat(X, Y, Z), size, color, light]); };
    const line = (a, b, color, light, dash) => {
      x.strokeStyle = rgb(color, light);
      x.setLineDash(dash ?? []);
      x.beginPath();
      x.moveTo(...flat(...a).slice(0, 2));
      x.lineTo(...flat(...b).slice(0, 2));
      x.stroke();
    };

    // The road to the door, and the line that the app reads the key list through.
    x.lineWidth = 1.5;
    line([road, 0, app.z], [door - 0.8, 0, app.z], [107, 119, 142], 0.55, [3, 7]);
    line([app.x, 0, list.rsa.z + 3.5], [app.x, 0, app.z - 6], [107, 119, 142], 0.55, [3, 7]);

    // The app: a low wall, a door and a floor of small lights that go out when it restarts.
    const shell = mix(COL.pq, [167, 177, 194], now.testing * 0.75), trouble = !now.lets && !now.down && shown < 5.05 ? 1 : 0;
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
    const clock = quiet ? 5.1 : t;
    for (let j = Math.floor((clock - travel - 1.6) / every); j <= Math.floor(clock / every); j++) {
      const age = clock - j * every;
      if (j < 0 || age < 0 || age > travel + 1.5) continue;
      const pq = now.testing > 0.5 && ((j % 6) + 6) % 6 === 2, color = pq ? COL.pq : COL.rsa;
      if (age < travel) {
        const X = road + (door - 0.6 - road) * (age / travel), appear = clamp(age * 3);
        for (let c = 0; c < 3; c++) cube(X - c * 1.05, 0.1, app.z, 0.86 - c * 0.12, color, (0.95 - c * 0.25) * appear);
      } else if (now.lets) {
        const after = (age - travel) / 1.5, X = door - 0.6 + 5.6 * Math.min(1, after * 1.8);
        for (let c = 0; c < 3; c++) cube(X - c * 1.05, 0.1, app.z, 0.86 - c * 0.12, mix(color, COL.ok, clamp(after * 5)), (0.95 - c * 0.2) * (1 - after));
      } else {
        const after = (age - travel) / 1.5, fall = after * after;
        for (let c = 0; c < 12; c++) cube(door - 1 - (1 + 7 * chance(c + j * 13, 2)) * after, 0.3 + 5.5 * chance(c + j * 13, 4) * after - 6 * fall, app.z + (chance(c + j * 13, 6) - 0.5) * 7 * after, 0.56 * (1 - after), COL.no, 0.95 * (1 - fall));
      }
    }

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

    cubes.sort((a, b) => a[2] - b[2]);
    const corners = (size, faces) => faces.map(points => points.map(([a, b, c]) => { const [X, Y] = flat(a * size / 2, b * size / 2, c * size / 2); return [X - ox, Y - oy]; }));
    const cache = new Map();
    for (const [X, Y, , size, color, light] of cubes) {
      const key = Math.round(size * 50);
      if (!cache.has(key)) cache.set(key, corners(key / 50, [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [1, 1, 1], [1, -1, 1]]]));
      cache.get(key).forEach((points, i) => {
        x.fillStyle = rgb(color, clamp(light) * [1, 0.74, 0.5][i]);
        x.beginPath();
        points.forEach(([a, b], n) => x[n ? 'lineTo' : 'moveTo'](X + a, Y + b));
        x.fill();
      });
    }
    for (const [a, b] of [[[-1, 0, -1], [-1, 0, 1]], [[-1, 0, 1], [1, 0, 1]], [[-1, 0, -1], [-1, 1, -1]], [[-1, 0, 1], [-1, 1, 1]], [[1, 0, 1], [1, 1, 1]], [[-1, 1, -1], [1, 1, -1]], [[1, 1, -1], [1, 1, 1]], [[1, 1, 1], [-1, 1, 1]], [[-1, 1, 1], [-1, 1, -1]]]) line(corner(...a), corner(...b), frame, faint, [4, 5]);
    x.setLineDash([]);

    // Names, so that nobody has to guess what the blocks are.
    const small = w < 480;
    x.font = '600 ' + (small ? 12 : 14) + 'px Archivo, sans-serif';
    x.textAlign = 'center';
    const label = (text, at, color, light = 1) => { if (light < 0.03) return; const [X, Y] = flat(...at); x.fillStyle = rgb(color, light); x.fillText(text, Math.max(x.measureText(text).width / 2 + 4, Math.min(w - x.measureText(text).width / 2 - 4, X)), Y); };
    const ink = [238, 241, 246];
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
export function follow(steps, onStep) {
  const line = () => matchMedia('(max-width: 900px)').matches ? 0.74 : 0.5;
  let current = -1;
  const progress = () => {
    const at = innerHeight * line();
    let p = 0;
    steps.forEach((step, i) => { const box = step.getBoundingClientRect(); if (box.top <= at) p = i + clamp((at - box.top) / box.height, 0, 0.999); });
    // Without motion, each step shows its most telling picture.
    return still() ? Math.floor(p) + [0.95, 0.95, 0.6, 0.45, 0.95, 0.95][Math.floor(p)] : p;
  };
  const check = () => { const step = Math.floor(progress()); if (step !== current) { current = step; onStep(step); } };
  addEventListener('scroll', check, { passive: true });
  addEventListener('resize', check);
  check();
  return progress;
}
