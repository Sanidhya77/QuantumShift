/* The change between screens: byte squares spread from the click, the screen changes behind them, then they clear. */
function wipe(cv, ox, oy, change) {
  if (still() || !cv) { change(); return; }
  const w = cv.clientWidth, h = cv.clientHeight, x = cv.getContext('2d'), S = Math.max(40, Math.round(w / 30)), T = [];
  cv.width = w; cv.height = h; cv.style.visibility = 'visible';
  const far = Math.hypot(Math.max(ox, w - ox), Math.max(oy, Math.min(h, innerHeight) - oy)) || 1;
  for (let y = 0; y < h; y += S) for (let q = 0; q < w; q += S) { const r = Math.random(); T.push([q, y, clamp(Math.hypot(q - ox, y - oy) / far) * 0.75 + Math.random() * 0.25, r < 0.05 ? rgb(COL.pq, 0.9) : r < 0.16 ? rgb(COL.pq, 0.3) : r < 0.18 ? rgb(COL.rsa, 0.85) : r < 0.6 ? '#12161e' : '#0b0e13']); }
  let t0 = performance.now(), out = false, over = false;
  const swapNow = () => { if (!out) { out = true; change(); t0 = performance.now() + 130; } }, end = () => { over = true; cv.style.visibility = 'hidden'; };
  const guard = setTimeout(() => { swapNow(); end(); }, 2600);
  const tick = (n) => {
    if (over) return; const p = (n - t0) / (out ? 560 : 430); x.clearRect(0, 0, w, h);
    for (const [q, y, d, c] of T) { const k = ease((p * 1.3 - d) / 0.3), s = S * (out ? 1 - k : k); if (s > 0.5) { x.fillStyle = c; x.fillRect(q + (S - s) / 2, y + (S - s) / 2, s + 0.6, s + 0.6); } }
    if (p >= 1) { if (out) { clearTimeout(guard); end(); return; } swapNow(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
