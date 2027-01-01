import { COL, clamp, ease, mix, play, rgb, still } from './motion.mjs';

/* The change between screens: byte squares spread from the click, the screen changes behind them, then they clear. */
export function wipe(cv, ox, oy, change) {
  if (still() || !cv) {
    change();
    return;
  }
  const w = cv.clientWidth,
    h = cv.clientHeight,
    x = cv.getContext('2d'),
    S = Math.max(40, Math.round(w / 30)),
    T = [];
  cv.width = w;
  cv.height = h;
  cv.style.visibility = 'visible';
  const far = Math.hypot(Math.max(ox, w - ox), Math.max(oy, Math.min(h, innerHeight) - oy)) || 1;
  for (let y = 0; y < h; y += S)
    for (let q = 0; q < w; q += S) {
      const r = Math.random();
      T.push([
        q,
        y,
        clamp(Math.hypot(q - ox, y - oy) / far) * 0.75 + Math.random() * 0.25,
        r < 0.05
          ? rgb(COL.pq, 0.9)
          : r < 0.16
            ? rgb(COL.pq, 0.3)
            : r < 0.18
              ? rgb(COL.rsa, 0.85)
              : r < 0.6
                ? '#12161e'
                : '#0b0e13',
      ]);
    }
  let t0 = performance.now(),
    out = false,
    over = false;
  const swapNow = () => {
      if (!out) {
        out = true;
        change();
        t0 = performance.now() + 130;
      }
    },
    end = () => {
      over = true;
      cv.style.visibility = 'hidden';
    };
  const guard = setTimeout(() => {
    swapNow();
    end();
  }, 2600);
  const tick = (n) => {
    if (over) return;
    const p = (n - t0) / (out ? 560 : 430);
    x.clearRect(0, 0, w, h);
    for (const [q, y, d, c] of T) {
      const k = ease((p * 1.3 - d) / 0.3),
        s = S * (out ? 1 - k : k);
      if (s > 0.5) {
        x.fillStyle = c;
        x.fillRect(q + (S - s) / 2, y + (S - s) / 2, s + 0.6, s + 0.6);
      }
    }
    if (p >= 1) {
      if (out) {
        clearTimeout(guard);
        end();
        return;
      }
      swapNow();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* What a broken RSA key would mean: bytes of the public key are copied, turned into the private key, and used to sign fake logins. */
export function attack(cv, bytes, get) {
  const N = 16,
    T = 9.4,
    rnd = (i, m) => {
      const v = Math.sin(i * 12.9898 + m * 78.233) * 43758.5453;
      return v - Math.floor(v);
    },
    lv = [0.22, 0.38, 0.58, 0.82];
  const fly = Array.from({ length: N * N }, (_, i) => ({
    c: i % N,
    r: (i / N) | 0,
    t: +bytes[i],
    a: 1 + ((i % N) / N) * 1.5 + rnd(i, 1) * 0.7,
    up: 0.35 + rnd(i, 2),
  }));
  let skip = 0;
  const p0 = play(
    cv,
    (x, w, h, t) => {
      const k = (t + skip) % T,
        trusted = get() === 0,
        s = Math.min(h * 0.036, w * 0.0125),
        cy = h * 0.5,
        X1 = w / 6,
        X2 = w / 2,
        X3 = (w * 5) / 6,
        gx = w * 0.69,
        fade = clamp((T - k) / 0.6);
      const cell = (cx, y0, a, b, z, c) => {
        const q = z / 2,
          X = (d) => cx + (a + d) * 0.88,
          Y = (d, e) => y0 + b + e + (a + d) * 0.26;
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(X(-q), Y(-q, -q));
        x.lineTo(X(q), Y(q, -q));
        x.lineTo(X(q), Y(q, q));
        x.lineTo(X(-q), Y(-q, q));
        x.fill();
      };
      const at = (v) => (v - 7.5) * s,
        back = (cx, col, k2) => {
          for (let d = 3; d > 0; d--) cell(cx - d * s * 0.42, cy - d * s * 0.2, 0, 0, N * s, rgb(col, k2 * (0.2 - d * 0.03)));
        };
      x.fillStyle = '#2a3240';
      x.fillRect(X2, cy - 1, X3 - X2, 2);
      /* the public key */
      const band = ((t * 0.5) % 1.6) * N;
      back(X1, COL.rsa, 1);
      for (const f of fly)
        cell(X1, cy, at(f.c), at(f.r), s * 0.82, rgb(COL.rsa, clamp(lv[f.t] + 0.5 * Math.exp(-Math.pow((f.c - band) / 1.3, 2)))));
      /* the private key, built from it */
      x.setLineDash([4, 5]);
      x.strokeStyle = rgb(COL.no, 0.55);
      x.lineWidth = 1;
      x.beginPath();
      const e = 8.3 * s;
      [
        [-e, -e],
        [e, -e],
        [e, e],
        [-e, e],
        [-e, -e],
      ].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X2 + a * 0.88, cy + b + a * 0.26));
      x.stroke();
      x.setLineDash([]);
      if (k > 3.3) back(X2, COL.no, clamp((k - 3.3) / 0.8) * fade);
      const flash = Math.exp(-Math.pow((k - 4.5) / 0.22, 2));
      for (const f of fly) {
        const p = clamp((k - f.a) / 1.15);
        if (p <= 0) continue;
        const q = p * p * (3 - 2 * p),
          land = p >= 1;
        const cx = X1 + (X2 - X1) * q,
          y0 = cy - Math.sin(q * Math.PI) * h * 0.2 * f.up,
          c = mix(COL.rsa, COL.no, clamp(q * 1.6 - 0.3));
        cell(cx, y0, at(f.c), at(f.r), s * (land ? 0.82 : 0.7), rgb(c, (land ? clamp(lv[f.t] + flash * 0.6) : 0.95) * fade));
      }
      /* fake logins on their way to the app */
      let inside = 0,
        bump = 0;
      for (let j = 0; j < 4; j++) {
        const go = k - 4.9 - j * 0.8;
        if (go < 0) continue;
        const stop = trusted ? X3 - s * 5 : gx - s * 1.5,
          start = X2 + s * 8,
          run = (1.05 * (stop - start)) / (gx - start),
          p = go / run;
        if (p < 1) {
          const px = start + (stop - start) * p;
          for (let d = 0; d < 5; d++) {
            x.fillStyle = rgb(COL.no, 0.5 - d * 0.1);
            x.fillRect(px - s * (2.6 + d * 1.5), cy - s * 0.4, s * 0.9, s * 0.8);
          }
          for (let c = 0; c < 9; c++) {
            x.fillStyle = rgb(COL.no, 0.65 + 0.35 * rnd(c + j * 9, 3));
            x.fillRect(px + ((c % 3) - 1.5) * s * 1.05, cy + (((c / 3) | 0) - 1.5) * s * 1.05, s * 0.88, s * 0.88);
          }
          if (trusted) bump = Math.max(bump, Math.exp(-Math.pow((px - gx) / (s * 3), 2)));
        } else {
          const age = go - run;
          if (trusted) inside += clamp(age / 0.35);
          else if (age < 0.9) {
            bump = Math.max(bump, 1 - age / 0.9);
            for (let c = 0; c < 22; c++) {
              const v = ease(age / 0.9),
                g = s * (0.95 - 0.6 * age);
              x.fillStyle = rgb(COL.no, (1 - age / 0.9) * 0.95);
              x.fillRect(
                gx - s * 1.5 - v * s * (3 + 13 * rnd(c + j * 31, 4)),
                cy + (rnd(c + j * 31, 5) - 0.5) * v * h * 0.46,
                g,
                g,
              );
            }
          }
        }
      }
      /* the gate: it opens for any key the app still trusts */
      const col = trusted ? COL.no : COL.ok,
        gap = trusted ? 2.4 : 0;
      for (let i = -8; i <= 8; i++) {
        if (Math.abs(i) < gap) continue;
        x.fillStyle = rgb(
          bump > 0.02 ? mix(COL.pq, col, clamp(bump * 1.4)) : COL.pq,
          0.6 + 0.4 * bump * Math.exp(-Math.abs(i) / 5),
        );
        x.fillRect(gx - s * 0.45, cy + i * s * 1.12 - s * 0.45, s * 0.9, s * 0.9);
      }
      /* the app */
      const bad = (inside / 4) * fade;
      back(X3, bad > 0.3 ? COL.no : COL.pq, 1);
      for (let i = 0; i < N * N; i++) {
        const c = i % N,
          r = (i / N) | 0,
          d = Math.hypot(c, r - 7.5) / 18 + rnd(i, 6) * 0.12,
          hot = clamp((bad * 1.35 - d) * 5),
          edge = c === 0 || r === 0 || c === N - 1 || r === N - 1 || r === 3;
        cell(
          X3,
          cy,
          at(c),
          at(r),
          s * 0.82,
          rgb(mix(COL.pq, COL.no, hot), clamp((edge ? 0.62 : 0.13 + 0.12 * rnd(i, 7)) + hot * 0.45)),
        );
      }
    },
    7.55,
  );
  /* A new answer starts at the moment the fake logins leave, so nobody waits for the first half again. */
  return {
    ...p0,
    redraw: () => {
      if (still()) p0.redraw();
      else skip = 4.7 - p0.now();
      while (skip < 0) skip += T;
    },
  };
}

/* The signature of the login being tested, one square for each byte, read from left to right. */
export function signature(cv, get) {
  const rnd = (i) => {
    const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
    return v - Math.floor(v);
  };
  return play(
    cv,
    (x, w, h, t) => {
      const g = get(),
        room = g.room || 2420,
        c = Math.max(2, Math.sqrt((w * h) / (room * 1.058))),
        rows = Math.floor(h / c),
        z = c * 0.74,
        cols = Math.ceil(room / rows),
        cx = (w - z) / (cols - 1),
        end = Math.ceil((g.pad || g.size || room) / rows);
      const head = g.on ? clamp((performance.now() - g.at) / 740) * (end + 3) : -9;
      for (let i = 0; i < room; i++) {
        const q = (i / rows) | 0,
          r = i % rows,
          near = Math.exp(-Math.pow((q - head) / 1.6, 2)),
          used = i < g.size,
          pad = i < g.pad;
        let col = COL.pq,
          k = 0.1 + 0.1 * rnd(i) + (g.size ? 0 : 0.2 * Math.exp(-Math.pow((q - (((t * 0.22) % 1.4) - 0.2) * cols) / 5, 2)));
        if (used) {
          col = COL[g.key];
          k = q < head ? 0.4 + 0.6 * rnd(i) : 0.24;
        } else if (pad) {
          col = [167, 177, 194];
          k = q < head ? 0.24 + 0.26 * rnd(i) : 0.16;
        }
        if ((used || pad) && near > 0.02) {
          col = mix(col, [240, 243, 255], near);
          k = Math.max(k, near);
        }
        x.fillStyle = rgb(col, clamp(k));
        x.fillRect(q * cx, r * c, z, z);
      }
    },
    2,
  );
}

/* The 256 bytes of one RSA key on a line of time. Three of these stand side by side, and the key wears away across them. */
export function erode(cv, bytes, part) {
  const wide = 32, high = 8, own = Array.from({ length: wide * high }, (_, i) => [((i * 7919) % 997) / 997, ((i * 5023) % 991) / 991]);
  return play(cv, (x, w, h, t) => {
    const step = Math.min(w / wide, h / high), size = step * 0.78, top = h - high * step, time = still() ? 0.4 : t * 0.16;
    for (let r = 0; r < high; r++) for (let c = 0; c < wide; c++) {
      const i = r * wide + c, [a, b] = own[i], along = part + c / wide, worn = clamp((along - 0.55) / 2.05), gone = a < worn;
      const color = along < 1 ? COL.rsa : mix(mix(COL.rsa, COL.un, clamp((along - 0.9) * 2)), COL.no, clamp((along - 1.8) * 1.8));
      const X = c * step, Y = top + r * step, light = 0.3 + 0.2 * bytes[i];
      if (!gone) {
        x.fillStyle = rgb(color, light);
        x.fillRect(X, Y, size, size);
        continue;
      }
      // An empty place stays behind, and its square drifts away again and again.
      x.fillStyle = rgb(color, 0.12);
      x.fillRect(X, Y, size, size);
      const k = (time + b) % 1, s = size * (1 - k);
      x.fillStyle = rgb(color, light * (1 - k) * 0.9);
      x.fillRect(X + (12 + 26 * b) * k + (size - s) / 2, Y - (8 + 34 * a) * k + (size - s) / 2, s, s);
    }
  }, 0);
}
