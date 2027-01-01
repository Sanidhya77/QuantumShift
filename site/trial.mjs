// "Test this plan" on the Switch screen. Every square is one model app at one moment, and gets its colour from real logins.
import { $, el, icon } from './dom.mjs';
import { COL, clamp, mix, play, rgb, still } from './motion.mjs';
import { chance } from './iso.mjs';
import { eventsOf } from './store.mjs';
import { clock, clockText, duration, moments, outcome } from './plan.mjs';

const button = $('#test-plan'), state = $('#trial-state'), host = $('#walls'), rows = 12, empty = [58, 70, 92];
const titles = {
  plan: ['Your plan', (cache, life) => 'Add the new key, wait ' + duration(cache) + ', switch, wait ' + duration(life) + ', remove RSA.'],
  longer: ['One number is wrong', cache => 'The same plan, but the apps remember the key list for ' + duration(cache * 2) + '.'],
  nowait: ['No waiting', () => 'Add the new key, switch and remove RSA in the same second.']
};
let times = null, run = null, done = null;

// A wall of 12 rows. Your own plan gets one more: a fake RSA login.
function wall(id) {
  const canvas = el('canvas'), marks = el('div', 'wall-marks'), result = el('p', 'wall-result'), about = el('p', 'soft'), point = el('p', 'small wall-point'), high = id === 'plan' ? rows + 1.6 : rows;
  const cells = Array.from({ length: rows }, () => null), born = [], node = el('article', 'panel wall wall-' + id, el('div', 'wall-head', el('div', '', el('h3', '', titles[id][0]), about), result), canvas, marks, point);
  let columns = null, sign = 0, reads = [], fakes = null, fakesAt = 0, hover = null;
  canvas.setAttribute('role', 'img');
  canvas.style.aspectRatio = 50 / high;
  const drawing = play(canvas, (x, w, h, t) => {
    const size = h / high, part = still() ? () => 1 : (since, column) => clamp((t - since) * 3.2 - column * 0.03);
    for (let c = 0; c < 50; c++) {
      const from = (columns ? columns[c].start : c * 2) / 100 * w, wide = (columns ? columns[c].end - columns[c].start : 2) / 100 * w, first = columns && columns[c].minute < sign ? COL.rsa : COL.pq;
      const square = (y, color, k, grow = 1) => { const side = (Math.min(wide, size) - 2) * grow; x.fillStyle = rgb(color, k); x.fillRect(from + (wide - side) / 2, y + (size - side) / 2, side, side); };
      for (let r = 0; r < rows; r++) {
        const own = chance(r * 50 + c, 4), k = cells[r] ? part(born[r], c) : 0, refused = cells[r]?.[c] === '0', near = hover && hover[0] === c && hover[1] === r;
        if (k < 1) square(r * size, empty, 0.34, 0.5);
        // A refused square flickers a little, like the logins that break in the story.
        if (k > 0) square(r * size, refused ? COL.no : first, near ? 1 : refused ? 0.82 + (still() ? 0 : 0.18 * Math.sin(t * 4 + own * 20)) : 0.52 + 0.4 * own, (0.4 + 0.6 * k) * (k < 1 ? 1 + 0.25 * Math.sin(k * Math.PI) : 1));
      }
      if (high === rows) continue;
      const k = fakes ? part(fakesAt, c) : 0, y = (rows + 0.6) * size;
      square(y, k ? mix(empty, fakes[c] === '1' ? COL.un : COL.ok, k) : empty, k ? 0.4 + 0.5 * k : 0.34, 0.5 + 0.5 * k);
    }
  }, 2);
  canvas.addEventListener('pointermove', event => {
    const box = canvas.getBoundingClientRect(), place = (event.clientX - box.left) / box.width * 100, row = Math.floor((event.clientY - box.top) / box.height * high), column = columns?.findIndex(({ end }) => place < end) ?? -1;
    hover = column >= 0 && cells[row] ? [column, row] : null;
    if (!hover) return;
    const { minute } = columns[column];
    point.textContent = clockText(minute) + ', app ' + (row + 1) + ', which read the list ' + (reads[row] ? duration(Math.max(1, Math.round(reads[row]))) + ' before the new key' : 'as the new key was added') + ': ' + (cells[row][column] === '0' ? 'a login was refused.' : 'every valid login was accepted.');
  });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  return {
    node,
    clear(cache, life) {
      cells.fill(null);
      fakes = columns = null;
      about.textContent = titles[id][1](cache, life);
      result.className = 'wall-result';
      result.textContent = '';
      point.textContent = '';
      canvas.setAttribute('aria-label', 'Not tested yet.');
      const at = moments(cache, life), list = id === 'nowait' ? [[12, 0, 'All three steps']] : [[12, 0, 'Add'], [null, at.sign, 'Switch'], [80, at.remove, 'Remove']];
      marks.replaceChildren(...list.map(([place, minute, name]) => { const { time, day } = clock(minute), mark = el('span', '', el('b', '', time), name, day && el('small', '', day)); if (place) mark.style.left = place + '%'; else mark.className = 'at-sign'; return mark; }));
      drawing.redraw();
    },
    begin(list, minute) { columns = list; sign = minute; },
    row({ app, read, cells: line }) { cells[app] = line; reads[app] = read; born[app] = drawing.now(); drawing.redraw(); },
    finish(summary) {
      const [tone, title, text] = outcome(summary);
      if (id === 'plan') { fakes = summary.fakes; fakesAt = drawing.now(); point.textContent = 'Bottom row: a fake RSA login, if RSA were broken. ' + (summary.fakesEnd === null ? 'It still works at the end.' : 'Every app refuses it from ' + clockText(summary.fakesEnd) + '.'); }
      result.className = 'wall-result ' + tone;
      result.replaceChildren(icon(tone), el('b', '', title), el('span', '', text));
      canvas.setAttribute('aria-label', titles[id][0] + '. ' + title + '. ' + text);
      drawing.redraw();
    }
  };
}
const walls = Object.fromEntries(Object.keys(titles).map(id => [id, wall(id)]));
host.append(...Object.values(walls).map(({ node }) => node));

function label(text) {
  $('span', button).textContent = text;
  button.setAttribute('aria-describedby', 'trial-state');
}
// The two times changed, so an earlier result no longer counts.
export function reset(cache, life) {
  if (times?.cache === cache && times.life === life) return;
  const had = done || run;
  run?.abort();
  run = done = null;
  times = { cache, life };
  for (const item of Object.values(walls)) item.clear(cache, life);
  label('Test this plan');
  state.textContent = had ? 'The times changed, so test the plan again.' : 'Takes about five seconds.';
}
export const tested = () => done;

async function start() {
  const { cache, life } = times, abort = run = new AbortController();
  done = null;
  for (const item of Object.values(walls)) item.clear(cache, life);
  label('Stop');
  state.textContent = 'Testing. Each row is one app.';
  try {
    for await (const event of eventsOf('/api/test-plan', { cache, life }, abort.signal)) {
      if (run !== abort) return;
      if (event.type === 'begin') for (const [id, item] of Object.entries(walls)) item.begin(event.columns, id === 'nowait' ? 0 : moments(cache, life).sign);
      else if (event.type === 'row') walls[event.id].row(event);
      else if (event.type === 'scenario') walls[event.id].finish(event);
      else if (event.type === 'done') done = event.result;
    }
    if (!done) throw Error('The test stopped early. Try again.');
    state.textContent = done.verdict === 'HOLDS' ? 'Your plan held. The other two walls show what a wrong number or no waiting would do.' : outcome(done.scenarios.find(row=>row.id==='plan'))[1] + '. Do not follow this plan.';
  } catch (error) {
    if (run !== abort) return;
    state.textContent = abort.signal.aborted ? 'Stopped. Nothing was proven.' : error.message;
    for (const item of Object.values(walls)) item.clear(cache, life);
  }
  run = null;
  label(done ? 'Test again' : 'Test this plan');
}
button.addEventListener('click', () => run ? run.abort() : start());

// The test plays by itself the first time the walls come into view, so the page never shows three empty boxes.
let autoStarted = false;
new IntersectionObserver((entries, observer) => {
  if (entries.some(entry => entry.isIntersecting) && !autoStarted && !run && !done && times) {
    autoStarted = true;
    observer.disconnect();
    start();
  }
}, { threshold: 0.3 }).observe(host);

export const leave = () => run?.abort();
