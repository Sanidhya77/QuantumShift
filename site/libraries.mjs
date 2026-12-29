// "Is your library one of them?" on Home. Every library is a small wall. The walls that fall refused a normal login in our test.
import { $, choices, el, mark } from './dom.mjs';
import { COL, clamp, ease, mix, play, rgb, still, swap } from './motion.mjs';
import { chance } from './iso.mjs';
import { offline } from './store.mjs';
import { advice } from './library-help.mjs';
import { scan } from './packages.mjs';

const host = $('#lib-tiles'), canvas = $('#lib-walls'), detail = $('#lib-detail'), cell = 12, high = 4;
const says = { KEEPS_WORKING: ['ok', 'Works'], LOCKS_OUT: ['no', 'Refused'], DEPENDS_ON_ORDER: ['un', 'Depends'] };
const long = {
  KEEPS_WORKING: 'skipped the new key and still accepted the login.',
  LOCKS_OUT: 'refused a normal login after the new key was added.',
  DEPENDS_ON_ORDER: 'refused a normal login when the new key came first in the list. It worked when the new key came last.'
};
let rows = null, side = 'twoYearsOld', chosen = 0, tiles = [], walls = null, places = [];

function draw(x, w, h, t) {
  tiles.forEach((tile, i) => {
    const [left, top, wide] = places[i] ?? [], count = Math.floor(wide / cell), tone = tile.tone;
    if (!count) return;
    const k = still() ? tile.to : tile.from + (tile.to - tile.from) * ease((t - tile.since - i * 0.03) / 0.8), size = wide / count;
    for (let c = 0; c < count; c++) {
      // A fallen wall leaves a broken edge. If only the order matters, half of it stands.
      const half = tile.half && c < count / 2, stays = half ? high : Math.floor(chance(c + i * 31, 7) * 2.6);
      for (let r = 0; r < high; r++) {
        const own = chance(c + r * 40, i + 11), falls = r < high - stays, drop = falls ? k * k * (high - r) * (0.6 + own * 0.6) : 0, y = Math.min(r + drop, high - 1);
        x.fillStyle = rgb(mix(COL.pq, tone, half ? 0 : k), (0.42 + 0.45 * own + (i === chosen ? 0.13 : 0)) * (falls ? 1 - k * 0.93 : 1));
        x.fillRect(left + c * size + 1, top + y * cell + 1, size - 2, cell - 2);
      }
    }
  });
}
function measure() {
  const box = canvas.getBoundingClientRect();
  places = tiles.map(({ block }) => { const own = block.getBoundingClientRect(); return [own.left - box.left, own.top - box.top, own.width]; });
  walls?.redraw();
}

function choose(i) {
  chosen = i;
  const row = rows[i];
  tiles.forEach(({ node }, k) => node.setAttribute('aria-pressed', String(k === i)));
  const line = (label, { version, result }) => el('div', '', el('dt', '', label), el('dd', '', mark([says[result][0], version], 'state'), ' ' + long[result]));
  detail.replaceChildren(
    el('div', '', el('p', 'quiet', row.language), el('h3', '', row.name)),
    el('dl', '', line('December 2024', row.twoYearsOld), line('Newest', row.now)),
    el('div', '', el('b', 'pq', 'What to do'), el('p', '', advice(row))));
  swap(detail);
  walls?.redraw();
}
function turn(next) {
  side = next;
  const t = walls?.now() ?? 0;
  rows?.forEach((row, i) => {
    const tile = tiles[i], [tone, word] = says[row[side].result];
    tile.from = tile.to;
    tile.to = tone === 'ok' ? 0 : 1;
    tile.half = row[side].result === 'DEPENDS_ON_ORDER' || (tile.to === 0 && tile.half);
    if (tone !== 'ok') tile.tone = COL[tone];
    tile.since = t;
    tile.state.replaceChildren(mark([tone, word], 'state'));
  });
  walls?.redraw();
}

choices($('#lib-versions'), ['Versions from December 2024', 'Newest versions'], i => turn(i ? 'now' : 'twoYearsOld'))(0);

export async function open() {
  if (rows) return;
  try {
    const response = await fetch('/libraries.json');
    if (!response.ok) throw Error();
    rows = (await response.json()).results;
  } catch { detail.replaceChildren(el('p', '', offline)); return; }
  tiles = rows.map(({ name, language }, i) => {
    const block = el('span', 'lib-block'), state = el('span'), node = el('button', 'lib', block, el('b', '', name.split(/ with |, /)[0]), el('span', 'small', language), state);
    node.type = 'button';
    node.addEventListener('click', () => { choose(i); detail.scrollIntoView({ block: 'nearest', behavior: still() ? 'instant' : 'smooth' }); });
    return { node, block, state, from: 0, to: 0, tone: COL.no, half: false, since: 0 };
  });
  host.append(...tiles.map(({ node }) => node));
  measure();
  walls = play(canvas, draw, 0);
  new ResizeObserver(measure).observe(host);
  // The walls fall when the reader gets here, not before.
  const arrive = new IntersectionObserver(([{ isIntersecting }]) => { if (!isIntersecting) return; arrive.disconnect(); turn(side); }, { threshold: 0.35 });
  arrive.observe(host);
  turn(side);
  if (!still()) for (const tile of tiles) { tile.to = 0; }
  choose(rows.findIndex(({ name }) => name.startsWith('Authlib')));
}

// The person's own package files. The browser reads them here and nothing leaves the page.
const outcomes = { LOCKS_OUT: ['no', 'Breaks'], DEPENDS_ON_ORDER: ['un', 'Depends on the order'], UNKNOWN: ['un', 'Not known'], KEEPS_WORKING: ['ok', 'Works'] };
const input = $('#own-files');
input.addEventListener('change', async () => {
  const chosen = [...input.files], box = $('#own-found');
  if (!chosen.length) return;
  try {
    const [tests, releases] = await Promise.all(['/libraries.json', '/releases.json'].map(async path => { const response = await fetch(path); if (!response.ok) throw Error(); return response.json(); }));
    // Two files can have the same name, so each keeps its place in the list.
    const files = await Promise.all(chosen.map(async (file, i) => ({ path: i + '/' + file.name, text: await file.text() })));
    const { read, found, unreadable } = scan(files, tests, releases), name = path => path.slice(path.indexOf('/') + 1);
    box.replaceChildren(...!read.length ? [el('p', '', 'These files could not be read as package lists. Try a lock file.')]
      : !found.length ? [el('p', '', 'None of the 27 libraries we tested is in there. Your app may use another one, so run the check on it.')]
      : [...found.map(({ result, package: library, version, file, reason, next, tested }) => {
          const confidence = tested===false && result!=='UNKNOWN' ? ' Inferred from nearby tested releases.' : '';
          return el('div', 'own-row', mark(outcomes[result], 'state'), el('div', '', el('b', 'mono', library + (version ? ' ' + version : '')), el('p', 'soft', reason + confidence + (next ? ' ' + next : '')), el('span', 'small', name(file))));
        }),
        el('p', 'small', 'This compares versions only. Run the check on your app to be sure.')]);
    if (unreadable.length) box.prepend(el('p', '', 'Not read — ' + unreadable.map(name).join(', ') + (read.length ? '. The result below is not complete.' : '')));
  } catch { box.replaceChildren(el('p', '', offline)); }
  // Choosing the same file again should read it again.
  input.value = '';
});
