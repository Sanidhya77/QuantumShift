// The Home page: three small pictures of the change, each with its own choices.
import { $, choices, el, mark } from './dom.mjs';
import { blocks, field, pqBlock, rsaBlock, swap } from './motion.mjs';
import { pqBytes, rsaBytes } from './keys.mjs';
import { attack, erode } from './scenes.mjs';
import { follow, story } from './story.mjs';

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
const steps = [...$('#story-steps').children];
let keys = null, scene = null, tale = null, risk = 0;

function showStage(i) {
  const { rsa, pq, apps } = stages[i];
  $('#rsa-role').textContent = rsa;
  $('#pq-role').textContent = pq;
  keys?.set(0, i === 2 ? 0.45 : 1);
  keys?.set(1, i ? 1 : 0);
  $('#home-apps').replaceChildren(...apps.map(([name, why, works], k) => {
    const run = el('div', 'run ' + (i === 2 ? 'pq ' : '') + (works ? 'full' : 'half') + ['', ' later', ' last'][k], el('i', 'pulse'), works ? null : el('i', 'burst'));
    run.setAttribute('aria-hidden', 'true');
    return el('div', 'app', el('div', '', el('b', '', name), el('span', 'small', why)), run, mark(works ? ['ok', 'Can log in'] : ['no', 'Login fails'], 'state'));
  }));
}
function showNeed(i) {
  const box = $('#need-answer'), [, title, text, next] = needs[i];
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
  const { when, tone, state } = steps[i].dataset;
  steps.forEach((step, k) => step.classList.toggle('on', k === i));
  $('#story-clock').textContent = when;
  $('#story-chip').replaceChildren(mark([tone, state], 'chip'));
  tale?.redraw();
}

const pickStage = choices($('#stages'), ['Today', 'New key added', 'Switched'], showStage);
choices($('#needs'), needs.map(([label]) => label), showNeed)(1);
choices($('#risks'), risks.map(([label]) => label), showRisk)(0);
pickStage(1);

export function open() {
  if (keys) return;
  field($('#home-field'), 'two');
  keys = blocks($('#home-keys'), [rsaBlock(rsaBytes, 0.2, 1, 0), pqBlock(pqBytes, 0.7, 1, 0)]);
  tale = story($('#story-scene'), follow(steps, showStep));
  scene = attack($('#risk-scene'), rsaBytes, () => risk);
  document.querySelectorAll('.erode').forEach((canvas, i) => erode(canvas, rsaBytes, i));
}
