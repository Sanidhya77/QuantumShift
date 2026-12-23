// Colours as numbers, for drawing. They match style.css.
export const COL = { pq: [147, 164, 255], rsa: [233, 223, 200], no: [255, 130, 115], ok: [98, 214, 169], un: [242, 189, 98] };
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const rgb = (c, k) => 'rgb(' + c.map((v, i) => Math.round(v * k + [11, 14, 19][i] * (1 - k))).join(',') + ')';
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
/* Runs draw(seconds) while the canvas is on screen. With Reduce Motion on, draws one finished frame. */
export function play(cv, draw, rest, fast = false) {
  const x = cv.getContext('2d'),
    t0 = performance.now(),
    mq = matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0,
    h = 0,
    id = 0,
    last = 0,
    seen = true,
    dead = false,
    sharp = fast ? 1.25 : 1.5,
    slow = 0;
  const size = () => {
    const d = Math.min(window.devicePixelRatio || 1, sharp);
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
    if (n - last > (fast ? 12 : 30)) {
      // A slow computer gets a softer picture instead of a stuttering one.
      slow = fast && n - last > 30 && n - last < 200 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 30 && sharp > 0.6) {
        slow = 0;
        sharp *= 0.75;
        size();
      }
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
