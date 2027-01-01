// The Check screen. Rows, scanner and log follow the real events of a run.
import { $, el, icon, results, verdicts } from './dom.mjs';
import { expectation, isLength, isRsa, loginName, logins, longestLength, newSigners, reportPath, usualNew } from './decide.mjs';
import { COL, field, still } from './motion.mjs';
import { blocks, pqBlock } from './blocks.mjs';
import { pqBytes } from './keys.mjs';
import { signature } from './scenes.mjs';
import { checkEvents, hosted, restartSample, sampleInput, store } from './store.mjs';

const form = $('#connect'), rows = $('#rows'), log = $('#log'), caret = el('span', 'caret');
const gates = [...$('#setup').children];
const setupStep = { found: 0, locked: 1, keys: 2 };
const failedStep = { OFFLINE: 0, OPEN: 1, NOT_FOUND: 1, ANSWER: 1, KEYS_NOT_READ: 2, LOGIN_REFUSED: 2 };
const answers = { accepted: 'accepted', refused: 'refused', large: 'too large', unexpected: 'unexpected' };
const problems = { offline: 'no app at this address', closed: 'connection dropped', timeout: 'no answer in time' };
const signatures = (id, size, alg) => ({
  before: 'Signature in this login: ' + size + ' bytes',
  after: 'Another ' + size + '-byte ' + (isRsa(alg) ? 'RSA' : alg) + ' signature, now with the new key in the list',
  quantum: 'Quantum-safe signature: ' + size.toLocaleString('en') + ' bytes',
  larger: size + ' bytes, padded to the quantum-safe size',
  expired: 'A real signature on a login that is out of date',
  fake: size + ' bytes signed by a stranger'
})[id];
const newAlg = () => run?.newAlg ?? form.elements.newAlg?.value ?? usualNew, room = () => newSigners[newAlg()];
const isNew = alg => Object.hasOwn(newSigners, alg);
const emptyScan = { size: 0, pad: 0, key: 'rsa', on: false, at: 0 };
const samples = { breaks: 'Report service (sample)', passes: 'Updated app (sample)', quiet: 'Billing app (sample)', fooled: 'Old login service (sample)' };
let scan = emptyScan, scanner = null, block = null, run = null, lastInput = null;

const attackNames = { unsigned: 'No signature', changed: 'Changed after signing', 'public-secret': 'Public key used as a password', 'own-key': 'Brings its own key', 'own-list': 'Points to another key list', 'other-app': 'Made for another app', 'other-issuer': 'From another issuer', 'too-early': 'Not valid yet' };
const unknownNames = { type: 'New key type', algorithm: 'New quantum-safe algorithm', curve: 'New elliptic curve' };
const wanted = (id, mode) => id === 'larger' ? 'Should not be too large' : expectation(id, mode) === 'accepted' ? 'Should be accepted' : 'Should be refused';
const mode = () => form.elements.mode.value;
const rowOf = Object.fromEntries(logins.map(({ id, name }) => {
  const title = el('b', '', name), want = el('span', 'small'), result = el('span', 'result', 'Waiting');
  const track = el('span', id === 'quantum' ? 'track pq' : 'track', el('i'), el('b'));
  track.setAttribute('aria-hidden', 'true');
  const row = el('li', 'row', el('span', 'name', title, want), track, result);
  rows.append(row);
  return [id, { row, title, want, result }];
}));

function setRow(id, state, content) {
  rowOf[id].row.className = 'row ' + state;
  rowOf[id].result.className = 'result';
  rowOf[id].result.replaceChildren(content);
}
function setGate(i, state) {
  gates[i].className = state;
  gates[i].querySelector('use').setAttribute('href', state === 'no' ? '#no' : state === 'ok' ? '#ok' : '#todo');
}
const idleNote = $('#idle-note').textContent;
function show(name, note) {
  // The pressed button is about to disappear, so keyboard focus moves to the one that replaces it.
  const from = document.activeElement?.closest('.six-foot');
  for (const id of ['idle', 'busy', 'over', 'problem']) $('#' + id).hidden = id !== name;
  if (from && from.id !== name) $('#' + name).querySelector('a, button').focus({ preventScroll: true });
  if (note) $('#' + name + '-note').textContent = note;
}
function setScan(next, text) {
  scan = { ...next, room: room() };
  scanner?.redraw();
  $('#signature-text').textContent = text;
}
function wants() {
  for (const { id } of logins) {
    rowOf[id].want.textContent = wanted(id, run?.mode ?? mode());
    rowOf[id].title.textContent = loginName(id, run?.alg ?? form.elements.alg.value);
  }
}
function clear() {
  for (const { id } of logins) setRow(id, '', 'Waiting');
  gates.forEach((_, i) => setGate(i, ''));
  $('#wait').hidden = true;
  $('#restart').disabled = false;
  $('#restart').textContent = 'Restart the sample app';
  block?.crack(0, 0);
  setScan(emptyScan, 'Room for one quantum-safe signature: ' + room().toLocaleString('en') + ' squares, one for each byte.');
  log.replaceChildren(el('span', 'small', 'Nothing sent yet. Press Run 6 checks. '), caret);
}

const seconds = at => (at / 1000).toFixed(2) + ' s';
function line(at, what, text, tone = '', end = '') {
  const last = end && typeof end !== 'string' ? end : el('span', '', end);
  caret.before(el('div', tone, el('span', '', seconds(at)), el('span', '', what), el('span', '', text), last));
}
const outcome = event => event.mixed ? Object.entries(event.mixed).map(([kind, times]) => times + ' ' + answers[kind]).join(', ') : event.status === null || event.status === undefined ? problems[event.problem] ?? 'no answer' : event.status + (event.meaning ? ' ' + answers[event.meaning] : '');

// Shows one event. Returns how long to leave it on screen before the next, in milliseconds.
function apply(event) {
  const at = run.at = event.at;
  // Asking again is part of the waiting, so it does not hide the message.
  if (event.type !== 'waiting' && event.type !== 'probe') $('#wait').hidden = true;
  switch (event.type) {
    case 'restart':
      line(at, 'App', 'Restarting the sample with the new list');
      return 300;
    case 'restarted':
      line(at, 'App', event.back ? 'Sample restarted' : 'Sample could not restart');
      return 300;
    case 'keys':
      line(at, 'Keys', 'Published ' + event.list.join(', '), 'keys-line');
      return 150;
    case 'order':
      line(at, 'Keys', 'Trying once more with the new key last: ' + event.list.join(', '), 'keys-line');
      $('#status').textContent = $('#busy-note').textContent = 'Trying the other key order';
      return 260;
    case 'setup':
      if (event.step === 'found') line(at, 'Sent', 'GET ' + run.path + ', no login', '', String(event.status));
      if (event.step === 'keys') line(at, 'Sent', 'GET ' + run.path + ', ' + run.alg + ', setup login', 'rsa', String(event.status));
      setGate(setupStep[event.step], 'ok');
      if (setupStep[event.step] < 2) setGate(setupStep[event.step] + 1, 'now');
      return 260;
    case 'probe':
      line(at, 'Sent', 'GET ' + run.path + ', ' + event.alg + ', key ' + event.kid + (event.kid.startsWith('spare') ? ', to see if the app uses the new list' : ', to make the app read the list'), isNew(event.alg) ? 'pq' : 'rsa', event.status === null ? 'no answer' : String(event.status));
      return 60;
    case 'waiting': {
      const quiet = event.fetched && run.sample === 'quiet';
      const [title, text] = quiet ? ['Logins still work, but something is wrong', 'The app fetched the new key list and still uses the old one. It looks fine from outside. Restart it and see what happens.']
        : event.fetched ? ['Your app fetched the new key list but still uses the old one', 'It may switch by itself, or it may have failed to read the list. Restart your test copy to find out.']
        : event.for === 'new-list' ? ['Waiting for your app to read the new key list', 'Many apps remember the old list for a while. Restart your test copy to continue at once.']
        : ['Waiting for your app to read the test keys', 'Check that the three settings are in place, then restart your test copy.'];
      const box = $('#wait');
      box.hidden = false;
      $('#restart').hidden = !quiet;
      setScan(emptyScan, 'The checks continue when your app has read the list.');
      $('b', box).textContent = title;
      $('p', box).textContent = text;
      $('.meter i', box).style.width = Math.min(100, event.waited / event.limit * 100) + '%';
      $('.small', box).textContent = Math.round(event.waited / 1000) + ' of ' + Math.round(event.limit / 1000) + ' seconds';
      $('#status').textContent = title;
      $('#busy-note').textContent = quiet ? 'Trying again every second.' : 'Trying again every few seconds.';
      return 0;
    }
    case 'sent': {
      const n = logins.findIndex(login => login.id === event.id) + 1, pq = isNew(event.alg);
      setRow(event.id, 'now', 'Testing');
      setScan({ size: event.signature, pad: event.id === 'larger' ? room() : 0, key: pq ? 'pq' : 'rsa', on: true, at: performance.now() }, signatures(event.id, event.signature, event.alg));
      $('#status').textContent = $('#busy-note').textContent = 'Testing ' + n + ' of 6';
      line(at, 'Sent', 'GET ' + run.path + ', ' + event.alg + ', key ' + event.kid + ({ larger: ', padded', expired: ', expired', fake: ', signed by a stranger' }[event.id] ?? ''), pq ? 'pq' : 'rsa');
      return 760;
    }
    case 'check': {
      const { check } = event, [tone, word] = results[check.result];
      setRow(check.id, 'done ' + tone, word);
      // The key block shows each answer: a band of colour, and a crack from the first failure on.
      block?.pulse(0, COL[tone]);
      if (check.result === 'fail') block?.crack(0, 1);
      rowOf[check.id].result.className = 'result ' + tone;
      rowOf[check.id].result.prepend(icon(tone));
      if (check.reason === 'RECOVERED') line(at, 'Got', 'Original login recovered. Key change unconfirmed.', '', el('span', tone, word));
      else if (check.reason) line(at, 'Skip', check.reason === 'OLD_LIST' ? 'The app never read the new key list' : 'Use of the new key list is unconfirmed', '', el('span', tone, word));
      else line(at, 'Got', outcome(check), '', el('span', tone, word));
      return 170;
    }
    case 'attack': {
      const { attack } = event, [tone, word] = results[attack.result];
      $('#status').textContent = $('#busy-note').textContent = 'Trying forged logins';
      line(at, 'Forged', attackNames[attack.id], '', el('span', tone, word));
      return 170;
    }
    case 'unknown': {
      const { unknown } = event, [tone, word] = results[unknown.result];
      $('#status').textContent = $('#busy-note').textContent = 'Trying made-up keys';
      line(at, 'Made up', unknownNames[unknown.id], '', el('span', tone, word));
      return 170;
    }
    case 'done': return finish(event);
    case 'stopped': return stopped();
  }
  return 0;
}

function finish(event) {
  const { result, help, text } = event;
  setScan(emptyScan, result.checks.some(check => !check.reason) ? 'All test logins were sent.' : 'No test login was checked.');
  if (result.verdict === 'SETUP') {
    setGate(failedStep[result.setup.code], 'no');
    if (result.setup.code === 'LOGIN_REFUSED') line(event.at, 'Sent', 'GET ' + run.path + ', ' + run.alg + ', setup login', 'rsa', result.setup.status === null ? 'no answer' : String(result.setup.status));
    caret.remove();
    showProblem(help.title, help.text);
    $('#status').textContent = 'Not tested';
    $('#check-when').textContent = 'The check could not start';
    return 0;
  }
  caret.remove();
  const [tone, word] = verdicts[result.verdict];
  $('#open-report').href = run.sample ? '#/sample' : '#/fix';
  $('#over-note').className = tone;
  $('#over-note').textContent = word + '. ' + text.headline + '.';
  $('#status').textContent = 'Finished in ' + (result.ms < 1000 ? result.ms + ' ms' : (result.ms / 1000).toFixed(1) + ' seconds');
  $('#check-when').textContent = 'Just checked';
  show('over');
  return 0;
}
function stopped() {
  caret.remove();
  $('#wait').hidden = true;
  for (const { id } of logins) if (!rowOf[id].row.classList.contains('done')) setRow(id, '', 'Not run');
  gates.forEach((gate, i) => { if (gate.className === 'now') setGate(i, ''); });
  setScan(emptyScan, 'Stopped. Nothing more was sent.');
  $('#status').textContent = 'Stopped';
  $('#check-when').textContent = 'Stopped before the end';
  show('idle', 'Stopped. Run it again when you are ready.');
  return 0;
}
function showProblem(title, text) {
  $('#problem b').textContent = title;
  $('#problem p').textContent = text;
  show('problem');
}

function invalid(input, message) {
  lastInput = null;
  input.setAttribute('aria-invalid', 'true');
  if (input.closest('details')) $('#more').open = true;
  input.focus();
  showProblem('Check the form', message);
  return null;
}
function readForm() {
  const { name, url, audience, claims, type, alg, newAlg, place, carrier, container, attack, unknownKeys, processes, subject, loginLength } = form.elements, count = Number(processes.value), length = Number(loginLength.value || NaN);
  for (const input of [name, url, audience, claims, carrier, processes, loginLength]) input.removeAttribute('aria-invalid');
  if (!name.value.trim()) return invalid(name, 'Give your app a name. It appears on the report.');
  if (!url.value.trim()) return invalid(url, 'Enter the address of a page in your test copy that only works after sign-in.');
  if (!audience.value.trim()) return invalid(audience, 'Enter an audience. my-app is fine if your app uses the settings shown.');
  let extra = {};
  try { if (claims.value.trim()) extra = JSON.parse(claims.value); } catch { return invalid(claims, 'The extra details are not valid JSON. Example: {"role":"admin"}'); }
  if (place.value && !carrier.value.trim()) return invalid(carrier, 'Enter the name of the ' + place.value + ' that holds the login.');
  if (!Number.isInteger(count) || count < 1 || count > 32) return invalid(processes, 'Enter a number of processes from 1 to 32.');
  if (!isLength(length)) return invalid(loginLength, 'Enter a login length from 0 to ' + longestLength.toLocaleString('en') + '.');
  return { name: name.value.trim(), url: url.value.trim(), mode: mode(), audience: audience.value.trim(), claims: extra, type: type.value,
    alg: alg.value, subject: subject.value.trim(), container: Boolean(container.value), newAlg: newAlg.value, attack: Boolean(attack.value), unknownKeys: Boolean(unknownKeys.value), loginLength: length, processes: count, ...(place.value && { [place.value]: carrier.value.trim() }) };
}

// The app often answers in a few milliseconds. The page then shows each event for a moment, so people can follow it.
// The log always gives the real times, and nothing is shown before it happened.
export async function start(input) {
  if (run) return;
  if (hosted) $('fieldset',form).disabled = true;
  clear();
  log.replaceChildren(caret);
  const abort = new AbortController(), queue = [];
  let wake = () => {}, ended = false, problem = null, finished = false;
  run = { abort, mode: input.mode, alg: input.alg ?? 'RS256', newAlg: input.newAlg ?? usualNew, sample: input.sample, path: input.sample ? '/api/me' : reportPath(input.url), skip: still() };
  lastInput = input;
  wants();
  show('busy', 'Setting up');
  $('#stop').textContent = 'Stop';
  $('#status').textContent = 'Setting up';
  $('#check-when').textContent = 'Checking now';
  setGate(0, 'now');
  const current = run;
  current.wake = () => wake();
  (async () => {
    try { for await (const event of checkEvents(input, abort.signal)) { queue.push(event); wake(); } }
    catch (error) { problem = error; }
    ended = true;
    if (!abort.signal.aborted) $('#stop').textContent = 'Skip to the result';
    wake();
  })();
  while (true) {
    if (current.stop) { stopped(); finished = true; break; }
    const event = queue.shift();
    if (!event) {
      if (ended) break;
      await new Promise(resolve => { wake = resolve; });
      continue;
    }
    const pause = apply(event);
    if (event.type === 'done' || event.type === 'stopped') { finished = true; break; }
    if (pause && !current.skip) await Promise.race([new Promise(resolve => setTimeout(resolve, pause)), new Promise(resolve => { current.hurry = resolve; })]);
  }
  run = null;
  if (hosted) $('fieldset',form).disabled = false;
  if (!finished) {
    clear();
    caret.remove();
    showProblem(problem?.form ? 'Check the form' : 'The check did not finish', problem?.message ?? 'The run ended early. Is QuantumShift still running?');
    $('#status').textContent = 'Not tested';
    $('#check-when').textContent = 'Not checked yet';
  }
}

function stopOrSkip() {
  if (!run) return;
  run.skip = true;
  if ($('#stop').textContent === 'Stop') { run.stop = true; run.abort.abort(); }
  run.hurry?.();
  run.wake();
}

// Starts again with the form, or with the same sample.
export const again = () => lastInput?.sample ? start(lastInput) : submit();
export function startSample(kind) {
  if (run) return;
  if (hosted) form.elements.sample.value = kind;
  setName(samples[kind]);
  return start(sampleInput(kind));
}
export function trySample(kind) {
  startSample(kind);
  if (innerWidth < 1000) $('.six').scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
}
async function restart() {
  const button = $('#restart');
  button.disabled = true;
  button.textContent = 'Restarting';
  // The pressed button is about to disappear, so keyboard focus moves to one that stays.
  $('#stop').focus({ preventScroll: true });
  try {
    await restartSample();
    if (run) line(run.at, 'You', 'Restarted the sample app');
  } catch { button.disabled = false; button.textContent = 'Restart the sample app'; }
}
function submit() {
  if (hosted) return trySample(form.elements.sample.value);
  const input = readForm();
  if (input && !run) { remember(input); setName(input.name); return start(input); }
}

function settings() {
  if (hosted || !store.settings) return;
  const at = 'http://' + (form.elements.container.value ? store.settings.containerHost : '127.0.0.1') + ':' + store.settings.port;
  $('#settings').textContent = 'JWKS_URL=' + at + '/keys\nISSUER=' + at + '\nAUDIENCE=' + (form.elements.audience.value.trim() || 'my-app');
}
const setName = name => { $('#check-name').textContent = name || 'Your app'; };

// Never persist a request URL, audience, subject or claims, including in older saved forms.
const memory = 'quantumshift-form';
function remember({ name, mode, type }) {
  const { alg, newAlg, place, carrier, container, processes, loginLength } = form.elements;
  try { localStorage.setItem(memory, JSON.stringify({ name, mode, type, alg: alg.value, newAlg: newAlg.value, place: place.value, carrier: carrier.value.trim(), container: container.value, processes: processes.value, loginLength: loginLength.value })); } catch { /* A private window may refuse. */ }
}
function recall() {
  try {
    const saved = JSON.parse(localStorage.getItem(memory));
    if (!saved) return;
    for (const key of ['name','mode','type','alg','newAlg','place','carrier','container','processes','loginLength']) {
      if (typeof saved[key] === 'string') form.elements[key].value = saved[key];
    }
    remember(saved);
  } catch { /* Start with an empty form. */ }
}

let ready = false;
export function open() {
  if (!ready) {
    ready = true;
    const view = $('[data-view=check]');
    field($('.field', view), 'scan');
    block = blocks($('.object', view), [pqBlock(pqBytes, 0.6, 1, 0, 0)], { scan: true, span: 24, host: $('.hero .wrap', view) });
    scanner = signature($('#signature'), () => scan);
  }
  settings();
}

function carrierRow() {
  const { place } = form.elements;
  $('#carrier-row').hidden = !place.value;
  $('#container-help').hidden = !form.elements.container.value;
  $('#carrier-row label').textContent = 'Name of the ' + (place.value || 'cookie');
}
if (!hosted) {
  form.elements.audience.value = 'my-app';
  recall();
  carrierRow();
}
form.addEventListener('submit', event => { event.preventDefault(); submit(); });
form.addEventListener('input', () => {
  if (hosted) {
    if (!run) {
      lastInput = null;
      clear();
      show('idle', idleNote);
      setName(samples[form.elements.sample.value]);
      $('#status').textContent = 'Ready to run';
      $('#check-when').textContent = 'Not checked yet';
    }
    return;
  }
  settings();
  carrierRow();
  if (run) return;
  // A finished result belongs to the old settings, so it leaves this screen. The Fix screen keeps it.
  clear();
  if (lastInput) { lastInput = null; $('#status').textContent = 'Ready to run'; $('#check-when').textContent = 'Not checked yet'; }
  show('idle', idleNote);
  setName(form.elements.name.value.trim());
  wants();
});
$('#try-sample')?.addEventListener('click', () => trySample('breaks'));
$('#restart').addEventListener('click', restart);
$('#stop').addEventListener('click', stopOrSkip);
$('#again').addEventListener('click', again);
$('#retry').addEventListener('click', again);
$('#copy')?.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#settings').textContent); $('#copy').textContent = 'Copied'; }
  catch { getSelection().selectAllChildren($('#settings')); $('#copy').textContent = 'Press Ctrl+C'; }
  setTimeout(() => { $('#copy').textContent = 'Copy'; }, 2000);
});
clear();
wants();
setName(hosted ? samples[form.elements.sample.value] : form.elements.name.value.trim());
