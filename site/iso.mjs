// Small cubes seen from above at an angle. The scenes on Home are built with these.
import { COL, clamp, mix, rgb } from './motion.mjs';
import { paint, stride } from './gl.mjs';

export const ink = [238, 241, 246], grey = [150, 160, 178], path = [107, 119, 142];
export const smooth = (from, to, v) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k); };
export const chance = (i, seed) => { const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); };

// A block of small cubes. Each cube has its own numbers, so that no two move alike.
export function slab([nx, ny, nz], cx, cy, cz) {
  const cubes = [];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const i = cubes.length;
    cubes.push({ i, x: cx + x - (nx - 1) / 2, y: cy + y, z: cz + z - (nz - 1) / 2, tone: 0.5 + 0.5 * chance(i, 3), far: chance(i, 5), side: chance(i, 7) - 0.5, lift: chance(i, 9) });
  }
  return cubes;
}

const straight = [0, 0, 0];
let data = new Float32Array(stride * 2048);

// The two axes run to the right and up, and to the right and down. Cubes wait until paint(), which draws the far ones first.
export function view(x, ox, oy, unit, angle = 0.72, tilt = 0.56, floor = null) {
  const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt), shapes = new Map();
  const flat = (X, Y, Z) => { const a = X * ca + Z * sa, b = -X * sa + Z * ca; return [ox + a * unit, oy - (Y * ct - b * st) * unit, Y * st + b * ct]; };
  let cubes = [];
  // The same view as flat(), as numbers for the graphics card.
  function camera() {
    const d = x.getTransform().a, w = x.canvas.width / d, h = x.canvas.height / d, u = 2 * unit / w, v = 2 * unit / h, far = 1 / 120;
    return new Float32Array([ca * u, sa * st * v, sa * ct * far, 0, 0, ct * v, -st * far, 0, sa * u, -ca * st * v, -ca * ct * far, 0, 2 * ox / w - 1, 1 - 2 * oy / h, 0, 1]);
  }
  const shape = size => [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [1, 1, 1], [1, -1, 1]]]
    .map(face => face.map(([a, b, c]) => { const [X, Y] = flat(a * size / 2, b * size / 2, c * size / 2); return [X - ox, Y - oy]; }));
  return {
    cube(X, Y, Z, size, color, light, turn = straight, glow = 0) { if (light > 0.02 && size > 0.02) cubes.push([...flat(X, Y, Z), size, color, light, X, Y, Z, turn, glow]); },
    line(a, b, color, light, dash = [], offset = 0) {
      if (light < 0.03) return;
      x.strokeStyle = rgb(color, light);
      x.setLineDash(dash);
      x.lineDashOffset = offset;
      x.beginPath();
      x.moveTo(...flat(...a).slice(0, 2));
      x.lineTo(...flat(...b).slice(0, 2));
      x.stroke();
      x.setLineDash([]);
    },
    label(text, at, color, light, width) {
      if (light < 0.03) return;
      const [X, Y] = flat(...at), half = x.measureText(text).width / 2 + 4;
      x.fillStyle = rgb(color, light);
      x.fillText(text, Math.max(half, Math.min(width - half, X)), Y);
    },
    paint() {
      const total = cubes.length * (floor === null ? 1 : 2);
      if (data.length < total * stride) data = new Float32Array(total * stride * 2);
      let at = 0;
      const put = (X, Y, Z, size, [r, g, b], light, [a, c, d], glow) => { data.set([X, Y, Z, size, r / 255, g / 255, b / 255, light, a, c, d, glow], at); at += stride; };
      for (const [, , , size, color, light, X, Y, Z, turn, glow] of cubes) {
        put(X, Y, Z, size, color, light, turn, glow);
        // A polished floor shows every cube once more, upside down and dim.
        if (floor !== null) put(X, 2 * floor - Y, Z, size, color, light * 0.2 * clamp(1 - (Y - floor) / 7), [-turn[0], turn[1], -turn[2]], glow);
      }
      if (paint(x, data, total, { camera: camera(), eye: [-sa * ct, st, ca * ct, 0] })) { cubes = []; return; }
      cubes.sort((a, b) => a[2] - b[2]);
      for (const [X, Y, , size, color, light] of cubes) {
        const key = Math.round(size * 50);
        if (!shapes.has(key)) shapes.set(key, shape(key / 50));
        shapes.get(key).forEach((points, i) => {
          x.fillStyle = rgb(color, clamp(light) * [1, 0.74, 0.5][i]);
          x.beginPath();
          points.forEach(([a, b], n) => x[n ? 'lineTo' : 'moveTo'](X + a, Y + b));
          x.fill();
        });
      }
      cubes = [];
    }
  };
}

// Logins on their way to a door. They glow green inside, or break. The clock may also run backwards.
export function stream(v, { from, door, z, clock, every = 0.86, travel = 2.6, color, passes, inside = 5, size = 0.86, light = 1 }) {
  const blow = inside / 5;
  for (let j = Math.floor((clock - travel - 1.5) / every); j <= Math.floor(clock / every); j++) {
    const age = clock - j * every, own = Math.abs(j) % 997, paint = typeof color === 'function' ? color(j) : color;
    if (age < 0 || age > travel + 1.5) continue;
    if (age < travel) {
      const X = from + (door - 0.6 - from) * (age / travel);
      for (let c = 0; c < 3; c++) v.cube(X - c * size * 1.22, 0.1, z, size * (1 - c * 0.14), paint, (0.95 - c * 0.25) * clamp(age * 3) * light);
      continue;
    }
    const after = (age - travel) / 1.5, fall = after * after;
    if (passes) {
      const X = door - 0.6 + (inside + 0.6) * Math.min(1, after * 1.8);
      for (let c = 0; c < 3; c++) v.cube(X - c * size * 1.22, 0.1, z, size * (1 - c * 0.14), mix(paint, COL.ok, clamp(after * 5)), (0.95 - c * 0.2) * (1 - after) * light);
    } else for (let c = 0; c < 12; c++) {
      v.cube(door - 1 - (1 + 7 * chance(c + own * 13, 2)) * after * blow, 0.3 + (5.5 * chance(c + own * 13, 4) * after - 6 * fall) * blow, z + (chance(c + own * 13, 6) - 0.5) * 7 * after * blow, size * 0.65 * (1 - after), COL.no, 0.95 * (1 - fall) * light, [after * 9 * (chance(c, 8) - 0.5), after * 7 * (chance(c, 9) - 0.5), after * 8]);
    }
  }
}

// A low wall with a door on the left and a floor of small lights.
export function app(v, { x, z, half, color, light = 1, floor = color, blink = () => 0.4 }) {
  const n = Math.round(half);
  for (let i = -n; i <= n; i++) {
    for (const Z of [-n, n]) v.cube(x + i, 0, z + Z, 0.9, color, 0.5 * light);
    if (Math.abs(i) < n) { v.cube(x + n, 0, z + i, 0.9, color, 0.5 * light); if (Math.abs(i) > 1 || n < 3 && i) v.cube(x - n, 0, z + i, 0.9, color, 0.5 * light); }
  }
  for (const side of n < 3 ? [-1, 1] : [-2, 2]) for (let y = 1; y < (n < 3 ? 3 : 4); y++) v.cube(x - n, y, z + side, 0.9, color, 0.75 * light);
  for (let Z = 1 - n; Z < n; Z++) for (let X = 1 - n; X < n; X++) v.cube(x + X, -0.3, z + Z, 0.42, floor, (0.16 + 0.26 * blink(chance((Z + n) * 20 + X + n, 11), (Z + n) / (2 * n))) * light);
}
