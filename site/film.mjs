// The opening of Home. Two real test keys, one cube for each byte: 256 for RSA and 1,312 for the quantum-safe key.
// Together they are 1,568 cubes, which also fill a wall of 56 by 28. The RSA cubes then spell 401, the answer for a refused login.
import { COL, clamp, mix, play, rgb, still } from './motion.mjs';
import { chance, smooth } from './iso.mjs';
import { paint, stride } from './gl.mjs';
import { pqBytes, rsaBytes } from './keys.mjs';

export const total = pqBytes.length + rsaBytes.length;

// The cells of a wall that spell 401. There are exactly as many as an RSA-2048 key has bytes.
export function digits(tall) {
  const [w, h, left, nick] = tall ? [8, 17, 10, 4] : [10, 16, 9, 3], stroke = 3, cells = [];
  const add = (x, y) => cells.push([x, y]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x >= w - stroke || (x < stroke && y < left) || (y >= left - stroke && y < left)) add(x, y);
    const edge = x < stroke || x >= w - stroke || y < stroke || y >= h - stroke, corner = (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
    if (edge && !corner) add(w + (tall ? 2 : 3) + x, y);
  }
  const one = 2 * w + (tall ? 6 : 7);
  for (let y = 0; y < h; y++) for (let x = 0; x < stroke; x++) add(one + x, y);
  for (let y = 1; y <= nick; y++) for (let x = 1; x <= 2; x++) if (tall || x + 0 <= y) add(one - x, y);
  return { cells, width: one + stroke, height: h };
}

export function wall(tall) {
  const [columns, rows] = tall ? [28, 56] : [56, 28], { cells, width, height } = digits(tall);
  const left = Math.floor((columns - width) / 2), top = tall ? 16 : 4, taken = new Set(cells.map(([x, y]) => (y + top) * columns + x + left));
  const at = i => [i % columns - (columns - 1) / 2, (rows - 1) / 2 - Math.floor(i / columns)];
  const rest = Array.from({ length: columns * rows }, (_, i) => i).filter(i => !taken.has(i));
  // Mixed up, so that every part of the key goes everywhere.
  const mixed = rest.map((cell, i) => [chance(i, 21), cell]).sort((a, b) => a[0] - b[0]).map(([, cell]) => cell);
  return { columns, rows, places: [...mixed, ...[...taken]].map(at) };
}

const levels = [0.36, 0.5, 0.7, 0.95];
function build() {
  const cubes = [];
  const block = (bytes, [nx, ny, nz], rsa) => {
    for (let i = 0; i < bytes.length; i++) {
      const y = Math.floor(i / (nx * nz)), z = Math.floor(i / nx) % nz, x = i % nx, n = cubes.length, a = chance(n, 1), b = chance(n, 2), c = chance(n, 3), d = chance(n, 4);
      const around = n * 2.399963, wide = 9 + 17 * Math.pow(a, 0.8);
      cubes.push({
        rsa, light: levels[+bytes[i]], a, b, c, d, push: 0,
        home: [(nx - 1) / 2 - x, (ny - 1) / 2 - y, (nz - 1) / 2 - z],
        open: [Math.cos(around) * wide, Math.sin(around) * wide, -72 + 100 * b],
        spin: [(a - 0.5) * 7, (b - 0.5) * 7, (c - 0.5) * 7]
      });
    }
  };
  block(pqBytes, [11, 11, 11], false);
  block(rsaBytes, [8, 4, 8], true);
  return cubes;
}

const lens = Math.tan(0.32);
/* progress() is 0 at the top of the page and 1 at the end of the opening. below() is where the text ends on a phone, in pixels. */
export function film(canvas, progress, below) {
  const cubes = build(), walls = { true: wall(true), false: wall(false) }, data = new Float32Array(total * stride), host = canvas.parentElement;
  const pointer = { x: -999, y: -999, on: 0, goal: 0, turnX: 0, turnY: 0 };
  let shown = progress();
  const move = event => { const box = canvas.getBoundingClientRect(); pointer.x = event.clientX - box.left; pointer.y = event.clientY - box.top; pointer.goal = event.pointerType === 'mouse' ? 1 : 0; };
  const leave = () => { pointer.goal = 0; };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  const drawing = play(canvas, (x, w, h, t) => {
    const quiet = still(), goal = progress();
    shown = quiet ? 0 : Math.abs(goal - shown) > 0.4 ? goal : shown + (goal - shown) * 0.14;
    const p = shown, aspect = w / h, tall = aspect < 1, { columns, rows, places } = walls[tall];
    pointer.on += (pointer.goal - pointer.on) * 0.08;
    pointer.turnX += ((pointer.x / w - 0.5) * pointer.on - pointer.turnX) * 0.05;
    pointer.turnY += ((pointer.y / h - 0.5) * pointer.on - pointer.turnY) * 0.05;

    const burst = smooth(0.08, 0.32, p), gather = smooth(0.42, 0.62, p), refuse = clamp((p - 0.62) / 0.09), drop = clamp((p - 0.83) / 0.17);
    const near = tall ? 58 : 35 * Math.max(1, 2.05 / aspect), under = tall ? (0.5 - below() / h) * near * 2 * lens - 9 : 0, wallAway = (tall ? columns / (2 * lens * aspect) : Math.min(rows / (2 * lens), columns / (2 * lens * aspect))) * 0.985;
    // On a narrow phone the rows stand a little further apart, so that the wall still fills the screen.
    const stretch = Math.max(1, wallAway * 2 * lens / rows);
    // The camera flies into the open key, then stops in front of the wall.
    const inside = near + (-14 - near) * smooth(0.06, 0.46, p), eye = inside + (wallAway - inside) * gather, wallAt = 0;
    const yaw = 0.72 + (quiet ? 0 : t * 0.12) + pointer.turnX * 1.1 + p * 5, tilt = 0.5 + pointer.turnY * 0.5;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(tilt), sx = Math.sin(tilt), wide = near * lens * 2 * aspect;
    const scale = h / (2 * lens), away = p * 1.6;
    const start = quiet ? 1 : clamp(t / 2.3), light = quiet ? 1 : clamp(t / 0.7);
    let n = 0;
    cubes.forEach((cube, i) => {
      // The key as a block. The RSA key stands in front of it.
      const [hx, hy, hz] = cube.home, gap = 1.03 + burst * 3;
      let X = hx * cy + hz * sy, Z = -hx * sy + hz * cy;
      const Y = hy * cx - Z * sx;
      Z = hy * sx + Z * cx;
      const [ox, oy, oz] = cube.rsa ? tall ? [4.8, under - 6, 8] : [wide * 0.415, -6.6, 7] : tall ? [-0.6, under, 0] : [wide * 0.25, 0.2, 0];
      X = X * gap + ox * (1 - burst);
      let Yy = Y * gap + oy * (1 - burst);
      Z = Z * gap + oz * (1 - burst);
      let rx = tilt, ry = yaw, rz = 0, size = 0.98, glow = 0;
      if (start < 1) {
        const k = 1 - Math.pow(1 - clamp(start * 1.7 - cube.d * 0.7), 4), far = 1 - k;
        X += (cube.a - 0.5) * 120 * far; Yy += (cube.b - 0.5) * 80 * far; Z += (cube.c * 60 - 90) * far;
        rx += cube.spin[0] * far; ry += cube.spin[1] * far;
      }
      // Open: a tunnel around the camera.
      const loose = clamp(burst * 1.5 - cube.d * 0.5), [tx, ty, tz] = cube.open, turn = p * 2.2, ct = Math.cos(turn), st = Math.sin(turn);
      X += (tx * ct - ty * st - X) * loose; Yy += (tx * st + ty * ct - Yy) * loose; Z += (tz - Z) * loose;
      rx += (cube.spin[0] * (1 + away) - rx) * loose; ry += (cube.spin[1] * (1 + away) - ry) * loose; rz += cube.spin[2] * loose;
      // Closed again: a wall of squares.
      const set = 1 - Math.pow(1 - clamp(gather * 1.6 - cube.c * 0.6), 3), [wx, wy] = places[i];
      X += (wx - X) * set; Yy += (wy * stretch - Yy) * set; Z += (wallAt + (cube.rsa ? 0.35 : 0) - Z) * set;
      rx -= rx * set; ry -= ry * set; rz -= rz * set;
      size += 0.035 * set;
      let color = cube.rsa ? COL.rsa : COL.pq, bright = cube.light + (1 - cube.light) * set * (cube.a < 0.12 ? 0.62 : 1);
      glow = set * 0.55;
      if (cube.rsa) {
        const off = smooth(cube.b * 0.7, cube.b * 0.7 + 0.3, refuse);
        bright *= 1 - 0.93 * off;
        Z -= 1.2 * off;
      }
      // Down: every square falls out of the wall.
      if (drop > 0) {
        const k = clamp(drop * 1.9 - (cube.rsa ? 0 : 0.12) - cube.d * 0.45 - (wy + rows / 2) / rows * 0.35), q = k * k;
        Yy -= q * rows * 1.5; Z += k * (cube.a - 0.2) * 16;
        rx += cube.spin[0] * k * 1.4; rz += cube.spin[2] * k;
        if (cube.rsa) { color = mix(COL.rsa, COL.no, 1); bright = Math.max(bright, clamp(k * 6)); }
        glow *= 1 - clamp(k * 5);
      }
      // The pointer pushes cubes away. They come back slowly.
      const depth = eye - Z;
      if (depth < 0.6) return;
      const px = w / 2 + X * scale / depth, py = h / 2 - Yy * scale / depth, near2 = ((px - pointer.x) ** 2 + (py - pointer.y) ** 2) / (Math.min(w, h) * 0.17) ** 2;
      const want = pointer.on > 0.02 && start === 1 ? Math.exp(-near2 * 1.6) * pointer.on : 0;
      cube.push += (want - cube.push) * (want > cube.push ? 0.22 : 0.05);
      if (cube.push > 0.004) {
        const k = cube.push, flat = set * (1 - drop), dx = (px - pointer.x) / w, dy = (py - pointer.y) / h;
        X += k * (1 - flat) * (dx * 34 + (cube.a - 0.5) * 4); Yy -= k * (1 - flat) * (dy * 24 + (cube.b - 0.5) * 4);
        Z += k * ((1 - flat) * (2 + 5 * cube.c) - flat * (1.5 + 3.5 * cube.c));
        rx += k * cube.spin[0] * 0.5 + flat * k * dy * 5; ry += k * cube.spin[1] * 0.5 + flat * k * dx * 7;
        glow *= 1 - 0.7 * k;
      }
      const o = n * stride;
      data[o] = X; data[o + 1] = Yy; data[o + 2] = Z; data[o + 3] = size;
      data[o + 4] = color[0] / 255; data[o + 5] = color[1] / 255; data[o + 6] = color[2] / 255; data[o + 7] = bright * light;
      data[o + 8] = rx; data[o + 9] = ry; data[o + 10] = rz; data[o + 11] = glow;
      n++;
    });
    const zn = 0.5, zf = 260, a = 1 / lens;
    const camera = new Float32Array([a / aspect, 0, 0, 0, 0, a, 0, 0, 0, 0, (zf + zn) / (zn - zf), -1, 0, 0, (2 * zf * zn) / (zn - zf) + eye * (zf + zn) / (zf - zn), eye]);
    const open = burst * (1 - gather);
    if (paint(x, data, n, { camera, eye: [0, 0, eye, 1], haze: [open > 0.02 ? 30 : 70, open > 0.02 ? 78 + 60 * (1 - open) : 260], light: [-0.38, 0.72, 0.58] })) return;
    // Without WebGL: flat squares, the far ones first.
    const order = Array.from({ length: n }, (_, i) => i * stride).sort((one, two) => data[one + 2] - data[two + 2]);
    for (const o of order) {
      const s = scale / (eye - data[o + 2]), side = data[o + 3] * s;
      x.fillStyle = rgb([data[o + 4] * 255, data[o + 5] * 255, data[o + 6] * 255], clamp(data[o + 7]));
      x.fillRect(w / 2 + data[o] * s - side / 2, h / 2 - data[o + 1] * s - side / 2, side, side);
    }
  }, 9, true);
  return { ...drawing, stop() { drawing.stop(); host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); } };
}
