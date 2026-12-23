// Colours as numbers, for drawing. They match style.css.
export const COL = { pq: [147, 164, 255], rsa: [233, 223, 200], no: [255, 130, 115], ok: [98, 214, 169], un: [242, 189, 98] };
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const rgb = (c, k) => 'rgb(' + c.map((v, i) => Math.round(v * k + [11, 14, 19][i] * (1 - k))).join(',') + ')';
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
/* Runs draw(seconds) while the canvas is on screen. With Reduce Motion on, draws one finished frame. */
export function play(cv, draw, rest) {
  const x = cv.getContext('2d'),
    t0 = performance.now(),
    mq = matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0,
    h = 0,
    id = 0,
    last = 0,
    seen = true,
    dead = false;
  const size = () => {
    const d = Math.min(window.devicePixelRatio || 1, 1.5);
    w = cv.clientWidth;
    h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
    x.setTransform(d, 0, 0, d, 0, 0);
  };
  const paint = (t) => {
    if (w && h) {
      x.clearRect(0, 0, w, h);
      draw(x, w, h, t);
    }
  };
  const tick = (n) => {
    id = 0;
    if (dead || !seen || mq.matches) return;
    if (n - last > 30) {
      last = n;
      paint((n - t0) / 1000);
    }
    id = requestAnimationFrame(tick);
  };
  const go = () => {
    if (dead) return;
    if (mq.matches) paint(rest);
    else if (seen && !id) id = requestAnimationFrame(tick);
  };
  const ro = new ResizeObserver(() => {
    size();
    paint(mq.matches ? rest : (performance.now() - t0) / 1000);
  });
  const io = new IntersectionObserver((e) => {
    seen = e[e.length - 1].isIntersecting;
    go();
  });
  size();
  paint(mq.matches ? rest : 0);
  ro.observe(cv);
  io.observe(cv);
  mq.addEventListener('change', go);
  go();
  return {
    redraw: () => {
      if (mq.matches) paint(rest);
    },
    now: () => (performance.now() - t0) / 1000,
    stop: () => {
      dead = true;
      cancelAnimationFrame(id);
      ro.disconnect();
      io.disconnect();
      mq.removeEventListener('change', go);
    },
  };
}
/* A lattice of points with two waves crossing it, like the two-slit picture in physics. */
export function field(cv, kind, get) {
  const ptr = { x: 0, y: 0, a: 0, on: false },
    host = cv.parentElement;
  const move = (e) => {
    const r = cv.getBoundingClientRect();
    ptr.x = (e.clientX - r.left) / r.width;
    ptr.y = (e.clientY - r.top) / r.height;
    ptr.on = true;
  };
  const leave = () => {
    ptr.on = false;
  };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  const p = play(
    cv,
    (x, w, h, t) => {
      const rows = 24,
        cols = Math.max(30, Math.min(74, Math.round(w / 17))),
        edge = get ? get() : 0.5;
      ptr.a += ((ptr.on ? 1 : 0) - ptr.a) * 0.08;
      const pu = (ptr.x - 0.5) * 9,
        pz = clamp((ptr.y - 0.1) / 0.85) * 6,
        scan = ((t * 0.16) % 1.3) - 0.15;
      for (let j = 0; j < rows; j++) {
        const z = j / (rows - 1),
          y0 = h * (0.12 + 0.82 * Math.pow(z, 1.55)),
          wide = 0.92 + 0.6 * z;
        for (let i = 0; i < cols; i++) {
          const u = i / (cols - 1) - 0.5,
            X = w * (0.5 + u * wide);
          if (X < -6 || X > w + 6) continue;
          const gx = u * 10,
            gz = z * 6,
            r1 = Math.hypot(gx + 2.3, gz - 0.4),
            r2 = Math.hypot(gx - 2.3, gz - 0.4);
          let a = (Math.sin(r1 * 2.9 - t * 1.5) + Math.sin(r2 * 2.9 - t * 1.5)) * 0.5;
          if (ptr.a > 0.01) {
            const r3 = Math.hypot(gx - pu, gz - pz);
            a += ptr.a * 0.9 * Math.sin(r3 * 4 - t * 4) * Math.exp(-r3 * 0.9);
          }
          let c,
            b = clamp(a * 0.5 + 0.5),
            pos = X / w;
          if (kind === 'break') {
            const q = Math.exp(-Math.pow((gx - 1.4) / 1.7, 2) - Math.pow((gz - 3.2) / 1.5, 2));
            a += q * Math.sin(i * 7.3 + j * 3.1 + Math.floor(t * 7)) * 0.9;
            b = clamp(b + q * 0.5);
            c = mix(COL.pq, COL.no, clamp(q * 1.5));
          } else if (kind === 'scan') {
            const q = Math.exp(-Math.pow((pos - scan) / 0.05, 2));
            b = clamp(b * 0.75 + q);
            c = mix(COL.pq, [225, 230, 255], q);
          } else c = mix(COL.rsa, COL.pq, clamp((pos - edge) * 5 + 0.5));
          const s = (1.1 + 3 * z) * (0.55 + 0.75 * b),
            k = clamp((0.14 + 1.0 * b * b) * (0.32 + 0.72 * z));
          x.fillStyle = rgb(c, k);
          x.fillRect(X - s / 2, y0 - a * h * 0.06 * (0.35 + z) - s / 2, s, s);
        }
      }
    },
    5.2,
  );
  return {
    ...p,
    stop: () => {
      p.stop();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
    },
  };
}
/* Elements marked data-r come in from the side that the reader scrolls towards, every time. data-x lines draw from the left once. Nothing is hidden if this never runs. */
export function reveal(root) {
  if (!root || still()) return () => {};
  const easing = 'cubic-bezier(.2,.7,.1,1)', seen = new WeakSet();
  let last = scrollY, up = false;
  const turn = () => {
    if (scrollY !== last) up = scrollY < last;
    last = scrollY;
  };
  addEventListener('scroll', turn, { passive: true });
  const io = new IntersectionObserver((entries) => {
    turn();
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      const line = target.hasAttribute('data-x'), again = seen.has(target), order = Number(target.getAttribute(line ? 'data-x' : 'data-r') || 0);
      seen.add(target);
      if (line) {
        io.unobserve(target);
        target.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 900, delay: 70 * order, easing, fill: 'backwards' });
      } else {
        target.animate([{ opacity: 0, transform: 'translateY(' + (up ? -34 : 34) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 750, delay: again ? 0 : 70 * order, easing, fill: 'backwards' });
      }
    }
  });
  root.querySelectorAll('[data-r],[data-x]').forEach((node) => io.observe(node));
  return () => {
    io.disconnect();
    removeEventListener('scroll', turn);
  };
}
export const swap = (el) => {
  if (el && !still())
    el.animate(
      [
        { opacity: 0, transform: 'translateX(14px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 380, easing: 'cubic-bezier(.2,.7,.1,1)' },
    );
};
/* A public key as a solid block, one small cube for each byte. Light travels through the gaps. Drag or point to turn it. */
export function blocks(cv, list, opt = {}) {
  const D = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ],
    lv = [0.09, 0.19, 0.34, 0.55],
    host = opt.host || cv;
  let tx = 0,
    ty = 0,
    rx = 0,
    ry = 0;
  const move = (e) => {
      const r = host.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
    },
    leave = () => {
      tx = ty = 0;
    };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  const B = list.map((o) => {
    const [nx, ny, nz] = o.size,
      n = o.bytes.length,
      cubes = [],
      id = (x, y, z) =>
        x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : nx * nz * (ny - 1 - y) + nx * (nz - 1 - z) + (nx - 1 - x);
    for (let y = 0; y < ny; y++)
      for (let z = 0; z < nz; z++)
        for (let x = 0; x < nx; x++) {
          const i = id(x, y, z);
          if (i >= n) continue;
          const s = ((i * 7919) % 997) / 997,
            q = ((i * 5023) % 991) / 991,
            a = s * 6.283,
            far = 9 + q * 12,
            d = Math.hypot(x - nx + 1, y - ny + 1, z - nz + 1);
          const c = {
            i,
            x: x - (nx - 1) / 2,
            y: y - (ny - 1) / 2,
            z: z - (nz - 1) / 2,
            s,
            t: +o.bytes[i],
            fx: Math.cos(a) * far,
            fy: (q - 0.35) * 16,
            fz: Math.sin(a) * far,
            w: (x / nx + y / ny + z / nz) / 3,
            bad: 0,
          };
          if (o.crack !== undefined && d < 5.6 + s * 1.6) {
            c.bad = 1 - d / 9;
            c.px = (x - nx * 0.55) * 0.34 * c.bad + (s - 0.5) * 0.9;
            c.py = (y - ny * 0.55) * 0.34 * c.bad + (q - 0.5) * 0.9;
            c.pz = (z - nz * 0.55) * 0.34 * c.bad + (s - q) * 0.7;
          }
          cubes.push(c);
        }
    const by = new Map(cubes.map((c) => [c.i, c]));
    for (const c of cubes) {
      const X = c.x + (nx - 1) / 2,
        Y = c.y + (ny - 1) / 2,
        Z = c.z + (nz - 1) / 2;
      c.open = D.map(([a, b, d]) => {
        const m = by.get(id(X + a, Y + b, Z + d));
        return !m || !!c.bad || !!m.bad;
      });
      c.shut = D.map(([a, b, d]) => !by.has(id(X + a, Y + b, Z + d)));
      c.edge = c.open.some(Boolean);
    }
    return { ...o, cubes, from: still() ? o.level : (o.start ?? o.level), to: o.level, at: 0, split: Number(o.crack ?? 0), torn: Number(o.crack ?? 0), wave: null };
  });
  const p = play(
    cv,
    (x, w, h, t) => {
      rx += (tx - rx) * 0.07;
      ry += (ty - ry) * 0.07;
      const th = 0.72 + (still() ? 0 : Math.sin(t * 0.28) * 0.34 + Math.min(1, (window.scrollY || 0) * 0.0011)) + rx * 0.9,
        ph = 0.56 + ry * 0.35,
        u = Math.min(h / 18.6, w / (opt.span || 32));
      const ct = Math.cos(th),
        st = Math.sin(th),
        cp = Math.cos(ph),
        sp = Math.sin(ph),
        sweep = ((t * 0.2) % 1.5) - 0.25;
      const flat = (X, Y, Z) => {
        const a = X * ct + Z * st,
          b = -X * st + Z * ct;
        return [a, -(Y * cp - b * sp), Y * sp + b * cp];
      };
      const quad = (n, k) => {
        const o = [n[0] * 0.5, n[1] * 0.5, n[2] * 0.5],
          e = n[0]
            ? [
                [0, 1, 0],
                [0, 0, 1],
              ]
            : n[1]
              ? [
                  [1, 0, 0],
                  [0, 0, 1],
                ]
              : [
                  [1, 0, 0],
                  [0, 1, 0],
                ];
        return [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => {
          const q = flat(
            o[0] + (e[0][0] * a + e[1][0] * b) * k,
            o[1] + (e[0][1] * a + e[1][1] * b) * k,
            o[2] + (e[0][2] * a + e[1][2] * b) * k,
          );
          return [q[0] * u, q[1] * u];
        });
      };
      const faces = D.map((n, i) => ({
        i,
        on: flat(...n)[2] > 0.001,
        full: quad(n, 0.5),
        in: quad(n, 0.41),
        sh: n[1] ? 1 : flat(...n)[0] > 0 ? 0.56 : 0.78,
      })).filter((f) => f.on);
      const fill = (q, a, b, c) => {
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(a + q[0][0], b + q[0][1]);
        x.lineTo(a + q[1][0], b + q[1][1]);
        x.lineTo(a + q[2][0], b + q[2][1]);
        x.lineTo(a + q[3][0], b + q[3][1]);
        x.fill();
      };
      for (const o of B) {
        // The crack opens or closes a little in every frame.
        o.split = still() ? o.torn : o.split + (o.torn - o.split) * 0.09;
        const age = t - o.at,
          split = o.split < 0.02 ? 0 : o.split,
          pass = o.wave && !still() ? (t - o.wave.at) * 1.1 - 0.15 : 9,
          moving = o.from !== o.to && age < 2.1 && (o.from < 0.02 || o.to < 0.02),
          ox = w * o.cx,
          oy = h * 0.5,
          draw = [];
        for (const c of o.cubes) {
          if (!moving && !(split ? c.edge : c.shut.some(Boolean))) continue;
          const k = still() ? 1 : ease((age - c.s * 0.8 - c.w * 0.4) / 0.85),
            L = o.from + (o.to - o.from) * k;
          if (L < 0.02) continue;
          const off = moving ? (o.to > o.from ? 1 - k : k) : 0,
            jit = c.bad && !still() ? Math.sin(t * 2.1 + c.s * 40) * 0.12 * c.bad : 0,
            gap = c.bad ? split : 0;
          const q = flat(
            c.x + c.fx * off + (gap && gap * (c.px + jit)),
            c.y + c.fy * off + (gap && gap * (c.py + jit)),
            c.z + c.fz * off + (gap && gap * c.pz),
          );
          draw.push([q[2], q[0] * u + ox, q[1] * u + oy, c, L, off]);
        }
        if (o.to < 0.02) {
          const [hx, hy, hz] = o.size.map((v) => v / 2),
            v = (a, b, c) => {
              const q = flat(a * hx, b * hy, c * hz);
              return [q[0] * u + ox, q[1] * u + oy];
            };
          x.strokeStyle = rgb(o.color, 0.6 * (still() ? 1 : clamp((age - 0.7) / 0.8)));
          x.lineWidth = 1;
          x.setLineDash([4, 5]);
          x.beginPath();
          for (const [a, b] of [
            [
              [1, 1, 1],
              [-1, 1, 1],
            ],
            [
              [-1, 1, 1],
              [-1, 1, -1],
            ],
            [
              [-1, 1, -1],
              [1, 1, -1],
            ],
            [
              [1, 1, -1],
              [1, 1, 1],
            ],
            [
              [1, 1, 1],
              [1, -1, 1],
            ],
            [
              [-1, 1, 1],
              [-1, -1, 1],
            ],
            [
              [1, 1, -1],
              [1, -1, -1],
            ],
            [
              [1, -1, 1],
              [-1, -1, 1],
            ],
            [
              [1, -1, 1],
              [1, -1, -1],
            ],
          ]) {
            x.moveTo(...v(...a));
            x.lineTo(...v(...b));
          }
          x.stroke();
          x.setLineDash([]);
        }
        draw.sort((a, b) => a[0] - b[0]);
        for (const [, X, Y, c, L, off] of draw) {
          const band = Math.exp(-Math.pow((c.w - sweep) / 0.09, 2)),
            loose = off > 0.01 || (c.bad && split),
            hit = pass < 1.3 ? Math.exp(-Math.pow((c.w - pass) / 0.13, 2)) : 0,
            plain = c.bad && split ? mix(o.color, COL.no, clamp(0.35 + c.bad) * split) : opt.scan ? mix(o.color, [232, 236, 255], band) : o.color,
            col = hit > 0.02 ? mix(plain, o.wave.color, hit) : plain,
            open = split ? c.open : c.shut,
            glow = Math.max(band, hit);
          for (const f of faces) {
            if (!loose && !open[f.i]) continue;
            if (!loose) fill(f.full, X, Y, rgb(col, (0.42 + 0.58 * glow) * L));
            fill(f.in, X, Y, rgb(col, clamp((lv[c.t] + 0.62 * glow + (loose ? 0.28 * (c.bad ? split : 1) : 0)) * f.sh) * L));
          }
        }
      }
    },
    1.6,
  );
  return {
    set: (i, v) => {
      const o = B[i];
      if (o.to === v) return;
      o.from = o.to;
      o.to = v;
      o.at = p.now();
      p.redraw();
    },
    // Breaks a block open, or makes it whole again.
    crack: (i, v) => {
      B[i].torn = v;
      p.redraw();
    },
    // Sends one band of colour through a block.
    pulse: (i, color) => {
      B[i].wave = { color, at: p.now() };
    },
    stop: () => {
      p.stop();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
    },
  };
}
export const rsaBlock = (bytes, cx, level, start) => ({ bytes, size: [8, 4, 8], color: COL.rsa, cx, level, start });
export const pqBlock = (bytes, cx, level, start, crack) => ({
  bytes,
  size: [11, 11, 11],
  color: COL.pq,
  cx,
  level,
  start,
  crack,
});
