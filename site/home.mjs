// The Home page: three small pictures of the change, each with its own choices.
import { $, choices, el, icon, mark } from './dom.mjs';
import { COL, clamp, field, still, swap } from './motion.mjs';
import { blocks, pqBlock, rsaBlock } from './blocks.mjs';
import { smooth } from './iso.mjs';
import { pqBytes, rsaBytes } from './keys.mjs';
import { attack, erode } from './scenes.mjs';
import { edge, madeUp, reach, signer } from './pictures.mjs';
import { film } from './film.mjs';
import { flood, word } from './squares.mjs';
import { follow, story } from './story.mjs';
import * as libraries from './libraries.mjs';

const yes = true, no = false;
const stages = [
  { rsa: 'Signs every login', pq: 'Not added yet', apps: [['Orders API', 'Reads the RSA key', yes], ['Web app', 'Reads the RSA key', yes], ['Report service', 'Reads the RSA key', yes]] },
  { rsa: 'Signs every login', pq: 'Published, not used yet', apps: [['Orders API', 'Understands both keys', yes], ['Web app', 'Skips the key it does not know', yes], ['Report service', 'Rejects the whole key list', no]] },
  { rsa: 'Kept for older logins', pq: 'Signs new logins', apps: [['Orders API', 'Understands both keys', yes], ['Web app', 'Cannot read the new logins', no], ['Report service', 'Rejects the whole key list', no]] }
];
const needs = [
  ['A hosted login provider signs them', 'You wait for your provider, but can test today', 'Your provider decides when quantum-safe signing arrives. Your own app still has to cope when the new key appears.', 'run the check on your app, and ask your provider for its plan.'],
  ['My own server or code signs them', 'You control the switch, so this is for you', 'You publish the keys and you also run the apps that read them. One old app can break when you add a new key.', 'run the check on each app that accepts your logins.'],
  ['I am not sure', 'Look at how your app checks a login', 'If people sign in through a page run by another company, that company probably signs. If your code creates the token, you do. Apps that only use simple server sessions may not need this tool.', 'search your code for “jwt” or “jwks”, then come back and choose.']
];
const risks = [
  ['RSA key still trusted', 'Lets the fake login in', 'no', 'The fake login looks perfect', 'It could claim to be any user, even an admin. Adding a quantum‑safe key does not stop it while your app still trusts the RSA key.'],
  ['RSA key removed', 'Refuses the fake login', 'ok', 'The same fake is now refused', 'Your app no longer trusts the RSA key, so its signature is worth nothing. This is why the last step of the switch matters most.']
];
const steps = [...$('#story-steps').children], rail = $('#story-rail'), touched = [...$('#touch-facts').children];
const cards = ['both', 'skips', 'rejects'].map(kind => {
  const canvas = el('canvas'), name = el('b'), why = el('span', 'small'), state = el('span', 'state');
  canvas.setAttribute('aria-hidden', 'true');
  return { kind, canvas, name, why, state, node: el('div', 'app', canvas, el('div', '', name, why), state) };
});
let keys = null, scene = null, tale = null, who = null, touch = null, small = [], stage = 1, need = 1, risk = 0, part = 0;

function showStage(i) {
  const { rsa, pq, apps } = stages[i];
  $('#rsa-role').textContent = rsa;
  $('#pq-role').textContent = pq;
  keys?.set(0, i === 2 ? 0.45 : 1);
  keys?.set(1, i ? 1 : 0);
  stage = i;
  cards.forEach((card, k) => {
    const [name, why, works] = apps[k];
    card.name.textContent = name;
    card.why.textContent = why;
    card.state.className = 'state ' + (works ? 'ok' : 'no');
    card.state.replaceChildren(icon(works ? 'ok' : 'no'), works ? 'Can log in' : 'Login fails');
  });
  for (const picture of small) picture.redraw();
}
function showNeed(i) {
  const box = $('#need-answer'), [, title, text, next] = needs[i];
  need = i;
  who?.redraw();
  $('h3', box).textContent = title;
  $('p', box).textContent = text;
  $('.rule span', box).textContent = next;
  if (keys) swap(box);
}
function showRisk(i) {
  const [, app, tone, title, text] = risks[i], box = $('#risk-answer');
  risk = i;
  $('#risk-app').textContent = app;
  $('#risk-app-name').className = tone;
  $('b', box).textContent = title;
  $('span', box).textContent = text;
  if (scene) { swap(box); scene.redraw(); }
}

function showStep(i) {
  const { tone, state } = steps[i].dataset;
  steps.forEach((step, k) => step.classList.toggle('on', k === i));
  [...rail.querySelectorAll('b')].forEach((node, k) => { node.className = k <= i ? steps[k].dataset.tone : ''; });
  $('#story-clock').textContent = $('.when', steps[i]).textContent;
  $('#story-chip').replaceChildren(mark([tone, state], 'chip'));
  tale?.redraw();
}

// How far a tall section has moved past the window: 0 when it arrives at the top, 1 when its end arrives at the bottom.
const passed = section => { const box = section.getBoundingClientRect(); return box.height > innerHeight + 1 ? clamp(-box.top / (box.height - innerHeight)) : 0; };
const opening = $('#film'), found = $('#found');
// The words of the opening come and go with the scroll. Without motion they simply stand below each other.
// Words that are out of sight stay readable for a screen reader, but a mouse can't press their buttons.
const show = (node, k) => { node.style.opacity = k.toFixed(3); node.classList.toggle('away', k < 0.3); };
function speak() {
  const text = $('#found-text');
  if (still()) { for (const node of [text, ...['open', 'inside', 'wall'].map(id => $('#film-' + id))]) { node.removeAttribute('style'); node.classList.remove('away'); } return; }
  const p = passed(opening), [full, gone] = flooded();
  show(text, smooth(0.8, 1, full) * (1 - smooth(0.02, 0.2, gone)));
  for (const [id, from, to, end, leave] of [['open', -2, -1, 0.05, 0.14], ['inside', 0.25, 0.33, 0.4, 0.46], ['wall', 0.69, 0.76, 0.82, 0.86]]) {
    const node = $('#film-' + id), come = smooth(from, to, p), go = smooth(end, leave, p);
    show(node, come * (1 - go));
    node.style.transform = 'translate3d(0,' + ((1 - come) * 60 - go * 90).toFixed(1) + 'px,0)';
  }
}
const flooded = () => { const box = found.getBoundingClientRect(); return [clamp((innerHeight - box.top) / (innerHeight * 1.05)), clamp((innerHeight * 0.98 - box.bottom) / (innerHeight * 0.9))]; };

// The row nearest to the middle of the window lights up its part of the picture.
function showPart() {
  const middle = innerHeight * 0.5, far = touched.map(row => { const box = row.getBoundingClientRect(); return Math.abs(box.top + box.height / 2 - middle); });
  const next = far.indexOf(Math.min(...far));
  if (next === part && touched[part].className) return;
  part = next;
  touched.forEach((row, i) => { row.className = i === part ? 'on' : ''; });
  touch?.redraw();
}

$('#home-apps').append(...cards.map(({ node }) => node));
rail.append(...steps.map(() => el('b')));
// Each word of a story title comes in by itself.
for (const title of document.querySelectorAll('#story-steps h3')) {
  title.replaceChildren(...title.textContent.split(' ').flatMap((word, i) => {
    const part = el('span', '', word);
    part.style.setProperty('--d', (0.04 + i * 0.05).toFixed(2));
    return i ? [' ', part] : [part];
  }));
}
const pickStage = choices($('#stages'), ['Today', 'New key added', 'Switched'], showStage);
choices($('#needs'), needs.map(([label]) => label), showNeed)(1);
choices($('#risks'), risks.map(([label]) => label), showRisk)(0);
pickStage(1);

export function open() {
  if (keys) return;
  const actions = $('#film-open .actions');
  film($('#film-scene'), () => passed(opening), () => actions.offsetTop + actions.offsetHeight);
  addEventListener('scroll', speak, { passive: true });
  addEventListener('resize', speak);
  speak();
  // Going back with the Tab key brings the first buttons back into sight.
  $('#film-open').addEventListener('focusin', event => { if (event.currentTarget.classList.contains('away')) scrollTo({ top: 0, behavior: 'instant' }); });
  flood($('#found-flood'), flooded);
  const arrived = () => flooded()[0] > 0.9 ? 1 : 0, ground = [11, 14, 19];
  word($('#word-refused'), 'Refused', { color: ground, ground: COL.pq, crumble: () => 0.75, get: arrived });
  word($('#word-accepted'), 'Accepted', { color: ground, ground: COL.pq, get: arrived });
  // How far a card has come up over the one before it.
  const up = canvas => clamp((innerHeight - canvas.closest('.card').getBoundingClientRect().top) / innerHeight), half = canvas => up(canvas) > 0.45 ? 1 : 0;
  const [check, fix, change] = ['check', 'fix', 'switch'].map(name => $('#word-' + name));
  word(check, 'Check', { color: ground, ground: COL.rsa, get: () => half(check) });
  word(fix, 'Fix', { color: ground, ground: COL.pq, get: () => half(fix), crumble: () => up(fix) > 0.97 ? 0 : 1 });
  word(change, 'Switch', { color: COL.pq, from: COL.rsa, get: () => half(change), turned: () => clamp((up(change) - 0.6) / 0.4) });
  word($('#sign'), 'QuantumShift', { color: COL.pq, cell: 30, get: () => { const box = $('#sign').getBoundingClientRect(); return box.top < innerHeight - box.height * 0.35 ? 1 : 0; } });
  libraries.open();
  field($('#home-field'), 'two');
  keys = blocks($('#home-keys'), [rsaBlock(rsaBytes, 0.2, 1, 0), pqBlock(pqBytes, 0.7, 1, 0)]);
  small = cards.map(({ canvas, kind }) => madeUp(canvas, kind, () => stage));
  tale = story($('#story-scene'), follow(steps, showStep, far => rail.style.setProperty('--far', far.toFixed(4))));
  who = signer($('#need-scene'), () => need);
  touch = reach($('#touch-scene'), () => part);
  for (const canvas of document.querySelectorAll('[data-edge]')) edge(canvas, canvas.dataset.edge === 'ground' ? ground : COL[canvas.dataset.edge]);
  addEventListener('scroll', showPart, { passive: true });
  showPart();
  scene = attack($('#risk-scene'), rsaBytes, () => risk);
  document.querySelectorAll('.erode').forEach((canvas, i) => erode(canvas, rsaBytes, i));
}
