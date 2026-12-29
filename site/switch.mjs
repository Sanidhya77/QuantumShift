// The Switch screen. The clock, the lanes and the words all come from plan.mjs.
import { $, el, saveFile } from './dom.mjs';
import { field, still } from './motion.mjs';
import { blocks, pqBlock, rsaBlock } from './blocks.mjs';
import { pqBytes, rsaBytes } from './keys.mjs';
import { hosted, store } from './store.mjs';
import { leave, reset, tested } from './trial.mjs';
import { cacheTimes, clock, duration, loginTimes, markdown, minuteAt, moments, placeOf, signAt, stateAt, steps } from './plan.mjs';

const view = $('[data-view=switch]'), cacheDial = $('#cache'), lifeDial = $('#life'), seek = $('#seek'), timeline = $('#timeline');
const stages = [
  ['Before the change', 'RSA key', 'Nothing to undo yet', 'ok'],
  ['Both keys are published', 'RSA key', 'Go back at once', 'ok'],
  ['New logins are quantum-safe', 'Quantum-safe key', 'Go back at once', 'ok'],
  ['The RSA key is gone', 'Quantum-safe key', 'Going back takes time', 'un']
];
const lists = ['RSA', 'RSA, quantum-safe', 'RSA, quantum-safe', 'Quantum-safe'];
let place = 0, frame = 0, wave = null, keys = null, lines = [];
const cache = () => cacheTimes[cacheDial.value], life = () => loginTimes[lifeDial.value];

function put(id, text, tone) {
  $(id).textContent = text;
  $(id).className = tone;
}

function draw() {
  const c = cache(), l = life(), minute = minuteAt(c, l, place), { stage, signer, fakes } = stateAt(c, l, minute), now = clock(minute);
  const [title, sign, back, tone] = stages[stage];
  $('#clock').textContent = now.time;
  $('#clock-day').textContent = now.day && now.day[0].toUpperCase() + now.day.slice(1);
  $('#now-title').textContent = title;
  put('#now-sign', sign, signer);
  put('#now-list', lists[stage], '');
  put('#now-back', stage === 3 ? 'Going back takes ' + duration(c) : back, tone);
  put('#now-fake', { work: 'Fake logins would work', ending: 'Fakes stop within ' + duration(c), refused: 'Fakes are refused' }[fakes], fakes === 'refused' ? 'ok' : 'un');
  timeline.style.setProperty('--p', place + '%');
  seek.value = place;
  seek.setAttribute('aria-valuetext', now.time + (now.day ? ' ' + now.day : '') + ', ' + title);
  for (const { node, from, to } of lines) node.className = 'login ' + node.dataset.key + (place < from ? ' ahead' : place >= to && to < 100 ? ' over' : '');
  [...$('#plan').children].forEach((step, i) => step.classList.toggle('on', stage === i + 1));
  keys?.set(0, stage < 2 ? 1 : stage === 2 ? 0.45 : 0);
  keys?.set(1, stage === 0 ? 0 : stage === 1 ? 0.6 : 1);
}

// Runs when one of the two times changes.
function rebuild() {
  const c = cache(), l = life(), at = moments(c, l);
  $('#cache-text').textContent = duration(c);
  $('#life-text').textContent = duration(l);
  cacheDial.setAttribute('aria-valuetext', duration(c));
  lifeDial.setAttribute('aria-valuetext', duration(l));
  timeline.style.setProperty('--x1', signAt(c, l) + '%');
  $('#walls').style.setProperty('--sign', signAt(c, l) + '%');
  reset(c, l);
  const marks = [at.add, at.sign, at.remove];
  $('.moments').querySelectorAll('b').forEach((node, i) => { const { time, day } = clock(marks[i]); node.textContent = time + (day ? ', ' + day : ''); });
  const first = minuteAt(c, l, 1.5), issued = [];
  for (let i = 0; i < 7; i++) issued.push([first + (c - first) * i / 6, 'rsa']);
  for (let i = 0; i < 5; i++) issued.push([c + 0.02 * l + l * 1.05 * i / 5, 'pq']);
  lines = issued.map(([minute, key], i) => {
    const from = placeOf(c, l, minute), to = placeOf(c, l, minute + l), node = el('i');
    node.dataset.key = key;
    Object.assign(node.style, { left: from + '%', width: Math.max(0, to - from) + '%', top: 120 + i * 12 + 'px' });
    return { node, from, to };
  });
  $('#logins').replaceChildren(...lines.map(({ node }) => node));
  $('#plan').replaceChildren(...steps(c, l).map(({ title, at: minute, text, back, easy }) => {
    const { time, day } = clock(minute);
    return el('div', '', el('h3', '', title + ' at ' + time + (day ? ' on ' + day : '')), el('p', 'soft', text), el('p', '', el('b', easy ? 'ok' : 'un', 'Way back:'), ' ' + back));
  }));
  draw();
}

function pause() {
  cancelAnimationFrame(frame);
  frame = 0;
  $('#play').textContent = place >= 100 ? 'Play again' : 'Play';
}
function play() {
  const from = place >= 100 ? 0 : place, begin = performance.now();
  $('#play').textContent = 'Pause';
  const tick = now => {
    place = Math.min(100, from + Math.max(0, now - begin) / 95);
    draw();
    if (place < 100 && !view.hidden) frame = requestAnimationFrame(tick);
    else pause();
  };
  frame = requestAnimationFrame(tick);
}
function moved() {
  pause();
  draw();
  wave?.redraw();
}

// The plan says what the last check of the person's own app means for step 1.
function advice() {
  const box = $('#switch-ready'), { own } = store;
  const [tone, text] = hosted ? ['plain', 'This demo only tests samples. Check every app that reads your keys with the local edition before step 1.']
    : !own ? ['plain', 'No app checked yet. Check every app that reads your keys before step 1.']
    : own.result.verdict !== 'READY' ? ['', own.result.name + ' has not passed the check. Fix it before step 1.']
    : own.result.mode === 'rsa' ? ['ok', own.result.name + ' can handle step 1. Before step 2, check it again with “Yes, accept both”.']
    : ['ok', own.result.name + ' passed the check. Check your other apps before step 1.'];
  // An app that was restarted to pass keeps its list until it restarts again, however long the plan waits.
  const slow = tone === 'ok' && own.result.usedAfter > 3000 ? ' It used the new key list after ' + Math.round(own.result.usedAfter / 1000) + ' seconds. If you restarted it to get there, restart it between steps 1 and 2, and again after step 3.' : '';
  box.className = 'callout ' + tone;
  $('use', box).setAttribute('href', tone === 'ok' ? '#ok' : '#note');
  $('span', box).textContent = text + slow;
}

export function open() {
  if (!wave) {
    wave = field($('.field', view), 'two', () => 1.15 - place / 100 * 1.3);
    keys = blocks($('.object', view), [rsaBlock(rsaBytes, 0.24, 1, 0), pqBlock(pqBytes, 0.72, 0)], { host: $('.hero .wrap', view) });
    if (still()) place = 52;
  }
  advice();
  draw();
  if (!still() && !frame && place === 0) setTimeout(() => { if (!frame && place === 0 && !view.hidden) play(); }, 900);
}
export function close() { pause(); leave(); }

cacheDial.max = cacheTimes.length - 1;
cacheDial.value = cacheTimes.indexOf(10);
lifeDial.max = loginTimes.length - 1;
lifeDial.value = loginTimes.indexOf(30);
for (const dial of [cacheDial, lifeDial]) dial.addEventListener('input', () => { pause(); rebuild(); wave?.redraw(); });
seek.addEventListener('input', () => { place = Number(seek.value); moved(); });
$('#play').addEventListener('click', () => frame ? pause() : play());
$('#save-plan').addEventListener('click', () => saveFile('quantumshift-switch-plan.md', 'text/markdown', markdown(cache(), life(), tested())));
rebuild();
