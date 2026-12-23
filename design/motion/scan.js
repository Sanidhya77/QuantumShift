/* The signature of the login being tested, one square for each byte, read from left to right. */
function signature(cv, get) {
  const rnd = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
  return play(cv, (x, w, h, t) => {
    const g = get(), c = Math.max(3, Math.sqrt(w * h / 2560)), rows = Math.floor(h / c), z = c * 0.74, cols = Math.ceil(2420 / rows), cx = (w - z) / (cols - 1), end = Math.ceil((g.pad || g.size || 2420) / rows);
    const head = g.on ? clamp((performance.now() - g.at) / 740) * (end + 3) : -9;
    for (let i = 0; i < 2420; i++) {
      const q = (i / rows) | 0, r = i % rows, near = Math.exp(-Math.pow((q - head) / 1.6, 2)), used = i < g.size, pad = i < g.pad;
      let col = COL.pq, k = 0.1 + 0.1 * rnd(i) + (g.size ? 0 : 0.2 * Math.exp(-Math.pow((q - ((t * 0.22) % 1.4 - 0.2) * cols) / 5, 2)));
      if (used) { col = COL[g.key]; k = q < head ? 0.4 + 0.6 * rnd(i) : 0.24; } else if (pad) { col = [167, 177, 194]; k = q < head ? 0.24 + 0.26 * rnd(i) : 0.16; }
      if ((used || pad) && near > 0.02) { col = mix(col, [240, 243, 255], near); k = Math.max(k, near); }
      x.fillStyle = rgb(col, clamp(k)); x.fillRect(q * cx, r * c, z, z);
    }
  }, 2);
}
