/* What a broken RSA key would mean: bytes of the public key are copied, turned into the private key, and used to sign fake logins. */
function attack(cv, bytes, get) {
  const N = 16, T = 9.4, rnd = (i, m) => { const v = Math.sin(i * 12.9898 + m * 78.233) * 43758.5453; return v - Math.floor(v); }, lv = [0.22, 0.38, 0.58, 0.82];
  const fly = Array.from({ length: N * N }, (_, i) => ({ c: i % N, r: (i / N) | 0, t: +bytes[i], a: 1 + (i % N) / N * 1.5 + rnd(i, 1) * 0.7, up: 0.35 + rnd(i, 2) }));
  let skip = 0;
  const p0 = play(cv, (x, w, h, t) => {
    const k = (t + skip) % T, trusted = get() === 0, s = Math.min(h * 0.036, w * 0.0125), cy = h * 0.5, X1 = w / 6, X2 = w / 2, X3 = w * 5 / 6, gx = w * 0.69, fade = clamp((T - k) / 0.6);
    const cell = (cx, y0, a, b, z, c) => { const q = z / 2, X = (d) => cx + (a + d) * 0.88, Y = (d, e) => y0 + b + e + (a + d) * 0.26; x.fillStyle = c; x.beginPath(); x.moveTo(X(-q), Y(-q, -q)); x.lineTo(X(q), Y(q, -q)); x.lineTo(X(q), Y(q, q)); x.lineTo(X(-q), Y(-q, q)); x.fill(); };
    const at = (v) => (v - 7.5) * s, back = (cx, col, k2) => { for (let d = 3; d > 0; d--) cell(cx - d * s * 0.42, cy - d * s * 0.2, 0, 0, N * s, rgb(col, k2 * (0.2 - d * 0.03))); };
    x.fillStyle = '#2a3240'; x.fillRect(X2, cy - 1, X3 - X2, 2);
    /* the public key */
    const band = ((t * 0.5) % 1.6) * N;
    back(X1, COL.rsa, 1);
    for (const f of fly) cell(X1, cy, at(f.c), at(f.r), s * 0.82, rgb(COL.rsa, clamp(lv[f.t] + 0.5 * Math.exp(-Math.pow((f.c - band) / 1.3, 2)))));
    /* the private key, built from it */
    x.setLineDash([4, 5]); x.strokeStyle = rgb(COL.no, 0.55); x.lineWidth = 1; x.beginPath();
    const e = 8.3 * s; [[-e, -e], [e, -e], [e, e], [-e, e], [-e, -e]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X2 + a * 0.88, cy + b + a * 0.26)); x.stroke(); x.setLineDash([]);
    if (k > 3.3) back(X2, COL.no, clamp((k - 3.3) / 0.8) * fade);
    const flash = Math.exp(-Math.pow((k - 4.5) / 0.22, 2));
    for (const f of fly) {
      const p = clamp((k - f.a) / 1.15); if (p <= 0) continue; const q = p * p * (3 - 2 * p), land = p >= 1;
      const cx = X1 + (X2 - X1) * q, y0 = cy - Math.sin(q * Math.PI) * h * 0.2 * f.up, c = mix(COL.rsa, COL.no, clamp(q * 1.6 - 0.3));
      cell(cx, y0, at(f.c), at(f.r), s * (land ? 0.82 : 0.7), rgb(c, (land ? clamp(lv[f.t] + flash * 0.6) : 0.95) * fade));
    }
    /* fake logins on their way to the app */
    let inside = 0, bump = 0;
    for (let j = 0; j < 4; j++) {
      const go = k - 4.9 - j * 0.8; if (go < 0) continue; const stop = trusted ? X3 - s * 5 : gx - s * 1.5, start = X2 + s * 8, run = 1.05 * (stop - start) / (gx - start), p = go / run;
      if (p < 1) { const px = start + (stop - start) * p; for (let d = 0; d < 5; d++) { x.fillStyle = rgb(COL.no, 0.5 - d * 0.1); x.fillRect(px - s * (2.6 + d * 1.5), cy - s * 0.4, s * 0.9, s * 0.8); } for (let c = 0; c < 9; c++) { x.fillStyle = rgb(COL.no, 0.65 + 0.35 * rnd(c + j * 9, 3)); x.fillRect(px + (c % 3 - 1.5) * s * 1.05, cy + (((c / 3) | 0) - 1.5) * s * 1.05, s * 0.88, s * 0.88); } if (trusted) bump = Math.max(bump, Math.exp(-Math.pow((px - gx) / (s * 3), 2))); }
      else { const age = go - run; if (trusted) inside += clamp(age / 0.35); else if (age < 0.9) { bump = Math.max(bump, 1 - age / 0.9); for (let c = 0; c < 22; c++) { const v = ease(age / 0.9), g = s * (0.95 - 0.6 * age); x.fillStyle = rgb(COL.no, (1 - age / 0.9) * 0.95); x.fillRect(gx - s * 1.5 - v * s * (3 + 13 * rnd(c + j * 31, 4)), cy + (rnd(c + j * 31, 5) - 0.5) * v * h * 0.46, g, g); } } }
    }
    /* the gate: it opens for any key the app still trusts */
    const col = trusted ? COL.no : COL.ok, gap = trusted ? 2.4 : 0;
    for (let i = -8; i <= 8; i++) { if (Math.abs(i) < gap) continue; x.fillStyle = rgb(bump > 0.02 ? mix(COL.pq, col, clamp(bump * 1.4)) : COL.pq, 0.6 + 0.4 * bump * Math.exp(-Math.abs(i) / 5)); x.fillRect(gx - s * 0.45, cy + i * s * 1.12 - s * 0.45, s * 0.9, s * 0.9); }
    /* the app */
    const bad = inside / 4 * fade;
    back(X3, bad > 0.3 ? COL.no : COL.pq, 1);
    for (let i = 0; i < N * N; i++) { const c = i % N, r = (i / N) | 0, d = Math.hypot(c, r - 7.5) / 18 + rnd(i, 6) * 0.12, hot = clamp((bad * 1.35 - d) * 5), edge = c === 0 || r === 0 || c === N - 1 || r === N - 1 || r === 3; cell(X3, cy, at(c), at(r), s * 0.82, rgb(mix(COL.pq, COL.no, hot), clamp((edge ? 0.62 : 0.13 + 0.12 * rnd(i, 7)) + hot * 0.45))); }
  }, 7.55);
  /* A new answer starts at the moment the fake logins leave, so nobody waits for the first half again. */
  return { ...p0, redraw: () => { if (still()) p0.redraw(); else skip = 4.7 - p0.now(); while (skip < 0) skip += T; } };
}
