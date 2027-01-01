// Shows one screen at a time. The address after # says which one.
import { $ } from './dom.mjs';
import { reveal } from './motion.mjs';
import { wipe } from './scenes.mjs';
import { buttons } from './squares.mjs';
import { refresh, store } from './store.mjs';
import * as home from './home.mjs';
import * as check from './check.mjs';
import * as fix from './fix.mjs';
import * as plan from './switch.mjs';
import * as key from './key.mjs';
import * as docs from './docs.mjs';

const screens = {
  home: ['home', home, 'QuantumShift'], check: ['check', check, 'Check your app'], fix: ['fix', fix, 'Report'],
  sample: ['fix', fix, 'Sample report'], switch: ['switch', plan, 'Plan a switch'],
  key: ['key', key, 'Attack a key'],
  docs: ['docs', docs, 'Docs'], future: ['docs', docs, 'Future plan'], papers: ['docs', docs, 'Papers'],
  libraries: ['home', home, 'QuantumShift'],
  // A shortcut from the story: opens Check and starts the sample that hides the lockout.
  lockout: ['check', check, 'Check your app']
};
let current = null, press = null, unveil = () => {}, moving = false;
const routeNow = () => { const name = location.hash.replace(/^#\/?/, ''); return location.hash.startsWith('#/') && screens[name] ? name : 'home'; };

async function show(route, focus) {
  const [view, screen, title] = screens[route], before = current;
  current = route;
  document.title = title === 'QuantumShift' ? title : title + ' · QuantumShift';
  for (const node of document.querySelectorAll('[data-view]')) node.hidden = !node.dataset.view.split(' ').includes(view);
  for (const step of document.querySelectorAll('[data-step]')) {
    if (step.dataset.step === view) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
  if (before) screens[before][1].close?.();
  const main = $('main[data-view="' + view + '"]'), place = route === 'libraries' ? $('#libraries') : route === 'home' && location.hash.length > 1 && !location.hash.startsWith('#/') && document.getElementById(location.hash.slice(1));
  if (place) place.scrollIntoView({ behavior: 'instant' });
  else scrollTo({ top: 0, behavior: 'instant' });
  if (focus) $(route === 'libraries' ? '#libraries h2' : 'h1', main).focus({ preventScroll: true });
  const opened = screen.open(route);
  unveil();
  unveil = reveal(main);
  if (route === 'lockout') {
    history.replaceState(null, '', '#/check');
    current = 'check';
    check.trySample('quiet');
  }
  await opened;
}

// Squares spread from the pressed link, the screen changes behind them, then they clear.
function change() {
  const route = routeNow();
  if (route === current || moving) return;
  const from = press && performance.now() - press.at < 1000 ? press : { x: innerWidth / 2, y: 0 };
  moving = true;
  wipe($('#wipe'), from.x, from.y, () => { moving = false; show(routeNow(), true); });
}

addEventListener('hashchange', change);
addEventListener('click', event => {
  const target = event.target.closest('a, button');
  if (!target) return;
  const box = target.getBoundingClientRect();
  press = { x: box.left + box.width / 2, y: box.top + box.height / 2, at: performance.now() };
}, true);
history.scrollRestoration = 'manual';
buttons(document);

// A strip that scrolls sideways fades at whichever edge has more to see, so it reads as swipeable.
function sideScroll(node) {
  const update = () => {
    const room = node.scrollWidth - node.clientWidth;
    node.style.setProperty('--fade-l', node.scrollLeft > 4 ? '28px' : '0px');
    node.style.setProperty('--fade-r', node.scrollLeft < room - 4 ? '28px' : '0px');
  };
  node.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(node);
  update();
}
document.querySelectorAll('.side-scroll').forEach(sideScroll);

try { await refresh(); }
catch { /* The Check screen says what to do when a check cannot start. */ }
if (!store.settings) $('#status').textContent = 'QuantumShift is not answering';
await show(routeNow(), false);
