// The Docs screen. The words are in index.html. This draws the sizes, one square for each byte, and moves between the parts.
import { $, choices } from './dom.mjs';
import { COL, clamp, field, play, rgb, still } from './motion.mjs';
import { chance } from './iso.mjs';
import { edge as border } from './pictures.mjs';

// Bytes of an RSA-2048 and an ML-DSA-44 key and signature, then characters of a whole sample login. test/docs.test.mjs measures them again.
export const sizes = { key: [256, 1312], signature: [256, 2420], login: [569, 3459] };
const cookie = 4096;
const views = [
  ['The key', sizes.key, 'bytes', 'Your app downloads this once and remembers it. One square is one byte.'],
  ['The signature', sizes.signature, 'bytes', 'This is made again for every login. One square is one byte.'],
  ['A whole login', sizes.login, 'characters', 'The outline is a full cookie, 4,096 bytes. A browser drops a bigger one. Both logins carry the same six made-up details.']
];
const parts = { future: '#docs-future', papers: '#docs-papers' };
let started = false, goal = views[0][1], limit = 0;

function draw(canvas) {
  const shown = [0, 0];
  let edge = 0;
  const layout = () => { const columns = canvas.clientWidth > 700 ? 128 : 64; return { columns, top: Math.ceil(sizes.login[0] / columns) + 2, rows: cookie / columns }; };
  const fit = () => { const { columns, top, rows } = layout(); canvas.style.height = Math.ceil(canvas.clientWidth / columns * (top + rows)) + 2 + 'px'; };
  new ResizeObserver(fit).observe(canvas.parentElement);
  fit();
  return play(canvas, (x, w, h, t) => {
    const { columns, top, rows } = layout(), cell = w / columns;
    edge = still() ? limit : edge + (limit - edge) * 0.1;
    [COL.rsa, COL.pq].forEach((color, k) => {
      shown[k] = still() ? goal[k] : shown[k] + (goal[k] - shown[k]) * 0.09;
      const count = Math.round(shown[k]), y0 = k ? top * cell : 0, sweep = (t * 0.22 % 1.6 - 0.3) * columns;
      for (let i = 0; i < count; i++) {
        const c = i % columns, r = Math.floor(i / columns), light = still() ? 0 : Math.exp(-(((c - sweep + r * 0.6) / 5) ** 2));
        x.fillStyle = rgb(color, clamp(0.42 + chance(i, k + 2) * 0.5 + light * 0.4));
        x.fillRect(c * cell, y0 + r * cell, cell - 1, cell - 1);
      }
    });
    if (edge > 0.02) { x.strokeStyle = rgb(COL.un, edge); x.lineWidth = 2; x.strokeRect(1, top * cell + 1, w - 2, rows * cell - 2); }
  }, 1);
}

export function open(route) {
  const view = $('[data-view=docs]');
  if (!started) {
    started = true;
    field($('.field', view), 'scan');
    border($('#docs-edge'), COL.pq);
    const drawing = draw($('#docs-sizes'));
    choices($('#docs-tabs'), views.map(([name]) => name), i => {
      const [, [rsa, pq], unit, note] = views[i];
      goal = views[i][1];
      limit = i === 2 ? 1 : 0;
      $('#docs-rsa').textContent = rsa.toLocaleString('en') + ' ' + unit;
      $('#docs-pq').textContent = pq.toLocaleString('en') + ' ' + unit;
      $('#docs-note').textContent = note;
      drawing.redraw();
    })(0);
    for (const button of view.querySelectorAll('[data-jump]')) button.addEventListener('click', () => {
      const heading = $('#' + button.dataset.jump + ' h2');
      $('#' + button.dataset.jump).scrollIntoView();
      heading.focus({ preventScroll: true });
    });
  }
  if (parts[route]) { $(parts[route]).scrollIntoView({ behavior: 'instant' }); $(parts[route] + ' h2').focus({ preventScroll: true }); }
}
