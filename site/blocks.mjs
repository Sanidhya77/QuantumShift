// A public key as a solid block, one small cube for each byte. Light travels through it, and the pointer turns it.
import { COL, clamp, ease, mix, play, still } from './motion.mjs';
import { view } from './iso.mjs';

const tones = [0.34, 0.5, 0.7, 0.96], white = [232, 236, 255];
export const rsaBlock = (bytes, cx, level, start) => ({ bytes, size: [8, 4, 8], color: COL.rsa, cx, level, start });
export const pqBlock = (bytes, cx, level, start, crack) => ({ bytes, size: [11, 11, 11], color: COL.pq, cx, level, start, crack });

// The cubes of one block. Byte 0 is the corner nearest to the reader. `crack` gives that corner places to break away to.
function build(block) {
  const [nx, ny, nz] = block.size, cubes = [];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const i = nx * nz * (ny - 1 - y) + nx * (nz - 1 - z) + (nx - 1 - x);
    if (i >= block.bytes.length) continue;
    const s = i * 7919 % 997 / 997, q = i * 5023 % 991 / 991, far = 9 + q * 12, d = Math.hypot(x - nx + 1, y - ny + 1, z - nz + 1);
    const cube = {
      x: x - (nx - 1) / 2, y: y - (ny - 1) / 2, z: z - (nz - 1) / 2, s, q, tone: tones[+block.bytes[i]], along: (x / nx + y / ny + z / nz) / 3, bad: 0,
      from: [Math.cos(s * 6.283) * far, (q - 0.35) * 16, Math.sin(s * 6.283) * far],
      outside: !x || !y || !z || x === nx - 1 || y === ny - 1 || z === nz - 1 || i < nx * nz
    };
    if (block.crack !== undefined && d < 5.6 + s * 1.6) {
      cube.bad = 1 - d / 9;
      cube.away = [(x - nx * 0.55) * 0.34 * cube.bad + (s - 0.5) * 0.9, (y - ny * 0.55) * 0.34 * cube.bad + (q - 0.5) * 0.9, (z - nz * 0.55) * 0.34 * cube.bad + (s - q) * 0.7];
    }
    cubes.push(cube);
  }
  const crack = Number(block.crack ?? 0);
  return { ...block, cubes, from: still() ? block.level : block.start ?? block.level, to: block.level, at: 0, split: crack, torn: crack, wave: null };
}

export function blocks(canvas, list, { host = canvas, span = 32, scan = false } = {}) {
  const aim = [0, 0], turn = [0, 0], all = list.map(build);
  const move = event => { const box = host.getBoundingClientRect(); aim[0] = (event.clientX - box.left) / box.width - 0.5; aim[1] = (event.clientY - box.top) / box.height - 0.5; };
  const leave = () => { aim[0] = aim[1] = 0; };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  const drawing = play(canvas, (x, w, h, t) => {
    turn.forEach((value, i) => { turn[i] += (aim[i] - value) * 0.07; });
    const calm = still(), angle = 0.72 + (calm ? 0 : Math.sin(t * 0.28) * 0.34 + Math.min(1, scrollY * 0.0011)) + turn[0] * 0.9, unit = Math.min(h / 18.6, w / span), sweep = t * 0.2 % 1.5 - 0.25;
    for (const block of all) {
      const v = view(x, w * block.cx, h * 0.5, unit, angle, 0.56 + turn[1] * 0.35);
      // The crack opens or closes a little in every frame.
      block.split = calm ? block.torn : block.split + (block.torn - block.split) * 0.09;
      const age = t - block.at, split = block.split < 0.02 ? 0 : block.split, pass = block.wave && !calm ? (t - block.wave.at) * 1.1 - 0.15 : 9;
      const moving = block.from !== block.to && age < 2.1 && (block.from < 0.02 || block.to < 0.02);
      if (block.to < 0.02) {
        const [a, b, c] = block.size.map(value => value / 2), light = 0.6 * (calm ? 1 : clamp((age - 0.7) / 0.8));
        for (const [from, to] of [[[a, b, c], [-a, b, c]], [[-a, b, c], [-a, b, -c]], [[-a, b, -c], [a, b, -c]], [[a, b, -c], [a, b, c]], [[a, b, c], [a, -b, c]], [[-a, b, c], [-a, -b, c]], [[a, b, -c], [a, -b, -c]], [[a, -b, c], [-a, -b, c]], [[a, -b, c], [a, -b, -c]]]) v.line(from, to, block.color, light, [4, 5]);
      }
      for (const cube of block.cubes) {
        if (!moving && !split && !cube.outside) continue;
        const k = calm ? 1 : ease((age - cube.s * 0.8 - cube.along * 0.4) / 0.85), level = block.from + (block.to - block.from) * k;
        if (level < 0.02) continue;
        const off = moving ? block.to > block.from ? 1 - k : k : 0, gap = cube.bad ? split : 0, shake = gap && !calm ? Math.sin(t * 2.1 + cube.s * 40) * 0.12 * cube.bad : 0;
        const [X, Y, Z] = cube.from.map((value, i) => [cube.x, cube.y, cube.z][i] + value * off + (gap && gap * (cube.away[i] + (i < 2 ? shake : 0))));
        const band = scan ? Math.exp(-(((cube.along - sweep) / 0.09) ** 2)) : 0, hit = pass < 1.3 ? Math.exp(-(((cube.along - pass) / 0.13) ** 2)) : 0;
        const plain = gap ? mix(block.color, COL.no, clamp(0.35 + cube.bad) * split) : mix(block.color, white, band * 0.8), spin = off * 5 + gap * cube.bad * 1.1;
        v.cube(X, Y, Z, off || gap ? 0.84 : 0.97, hit > 0.02 ? mix(plain, block.wave.color, hit) : plain, clamp(cube.tone + 0.6 * Math.max(band, hit) + 0.25 * gap) * level, [spin * (cube.s - 0.5), spin * (cube.q - 0.5), spin * (cube.s - cube.q)], Math.max(band, hit) * 0.5);
      }
      v.paint();
    }
  }, 1.6);
  return {
    set(i, level) {
      const block = all[i];
      if (block.to === level) return;
      Object.assign(block, { from: block.to, to: level, at: drawing.now() });
      drawing.redraw();
    },
    // Breaks a block open, or makes it whole again.
    crack(i, value) { all[i].torn = value; drawing.redraw(); },
    // Sends one band of colour through a block.
    pulse(i, color) { all[i].wave = { color, at: drawing.now() }; },
    stop() {
      drawing.stop();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
    }
  };
}
