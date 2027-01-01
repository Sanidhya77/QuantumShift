// The Fix screen. It shows the last result of the person's own app, or of the sample app.
import { $, el, icon, mark, results, verdicts } from './dom.mjs';
import { expectation, isRsa, loginName, newSigners, usualNew } from './decide.mjs';
import { field, swap } from './motion.mjs';
import { blocks, pqBlock } from './blocks.mjs';
import { pqBytes } from './keys.mjs';
import { checkEvents, hosted, sampleInput, store } from './store.mjs';
import { again, startSample } from './check.mjs';

const view = $('[data-view=fix]'), detail = $('#detail');
const tones = { pass: 'ok', fail: 'no', unproven: 'mut' };
const answers = { accepted: 'accepted', refused: 'refused', large: 'too large', unexpected: 'unexpected' };
const problems = { offline: 'no app at this address', closed: 'dropped', timeout: 'too late' };
const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
let drawings = [], shown = null;

const link = (label, href, className) => { const node = el('a', className, label); node.href = href; return node; };
const button = (label, className, action) => { const node = el('button', className, label); node.type = 'button'; node.addEventListener('click', action); return node; };
const answerOf = check => !check.alg ? 'Not sent' : check.mixed ? 'Mixed' : check.status === null ? problems[check.problem] ?? 'no answer' : String(check.status);
const wanted = (id, mode) => id === 'larger' ? 'Should not be too large' : expectation(id, mode) === 'accepted' ? 'Should be accepted' : 'Should be refused';

function hero(kind, block) {
  for (const drawing of drawings) drawing.stop();
  drawings = [field($('.hero .field', view), kind), blocks($('.hero .object', view), [block], { span: 24, host: $('.hero .wrap', view) })];
}
function head(context, chip, title, summary, actions) {
  $('#fix-context').replaceChildren(...context.map((text, i) => el(i ? 'span' : 'b', '', text)));
  $('#fix-chip').replaceChildren(...(chip ? [mark(chip, 'chip')] : []));
  $('#fix-title').textContent = title;
  $('#fix-summary').textContent = summary;
  $('#fix-actions').replaceChildren(...actions);
}
function go(action) {
  location.hash = '#/check';
  action();
}

// Where a login most likely stops. Only the app's answer is certain.
function stop(check, result) {
  const after = result.checks.find(({ id }) => id === 'after');
  if (!check.alg) return 'unsent';
  if (check.meaning === 'accepted') return 'through';
  if (check.meaning === 'large') return 'at-size';
  return check.id !== 'before' && check.meaning === 'refused' && after.meaning === 'refused' ? 'at-list' : '';
}
function circuit({ result, text }) {
  const { newAlg = usualNew } = result, isNew = alg => Object.hasOwn(newSigners, alg);
  const rows = result.checks.map((check, i) => {
    const place = stop(check, result), [tone, word] = results[check.result], pq = check.id === 'quantum' || isNew(check.alg), failed = check.result === 'fail';
    const quiet = check.result === 'pass' && check.expected === 'same' && check.meaning === 'refused';
    const hit = at => failed && place === at ? ' hit' : '';
    const wire = el('span', 'wire ' + place + (pq ? ' pq' : ''),
      i ? el('i', 'drop') : null,
      el('i', 'pulse'), failed && place !== 'through' ? el('i', 'burst') : null,
      el('span', 'gate g1 ' + (place === 'at-size' ? 'no' : pq ? 'pq' : 'rsa') + hit('at-size'), pq ? newAlg : result.alg),
      el('span', 'gate g2 ' + (place === 'at-list' ? tones[check.result === 'pass' ? 'unproven' : check.result] : place === 'through' ? 'ok' : 'mut') + hit('at-list'), check.id === 'before' ? '1 key' : '3 keys'),
      el('span', 'gate g3 ' + (quiet ? 'mut' : tones[check.result]) + (place === '' || place === 'through' ? hit(place) : ''), answerOf(check)));
    wire.style.setProperty('--wait', i * -0.37 + 's');
    const row = button('', 'row' + (i === 5 ? ' tail' : ''), () => choose(i));
    row.append(el('span', 'name', el('b', '', loginName(check.id, result.alg)), el('span', 'small', wanted(check.id, result.mode))), wire, mark([tone, word], 'result'));
    return row;
  });
  const join = el('div', 'row join', el('span', 'name', el('b', 'pq', 'New key added to the list')), el('span', 'wire pq', el('i', 'drop'), el('i', 'pulse'), el('i', 'joint'), el('span', 'gate g1 pq', newAlg)), el('span', 'small', { RECOVERED: 'Use unconfirmed', OLD_LIST: 'Never read', NOT_USED: 'Read, not used', SOME_OLD: 'Used by some copies' }[result.checks[1].reason] ?? (result.checks[1].meaning === 'accepted' ? 'Used by the app' : 'Read by the app')));
  function choose(i) {
    rows.forEach((row, k) => row.setAttribute('aria-pressed', String(k === i)));
    const check = result.checks[i], words = text.checks[i];
    $('h3', detail).textContent = words.title;
    $('p', detail).textContent = words.text;
    $('p:last-child span', detail).textContent = words.next;
    const facts = [['Request', 'GET ' + result.path], ['Expected', check.expected === 'same' ? 'same as the login before the padding' : check.expected]];
    if (check.alg) facts.push(
      ['Signed with', check.alg + (check.id === 'fake' ? ', by a stranger as ' : ', key ') + check.kid, isNew(check.alg) ? 'pq' : 'rsa'],
      ['Key list', check.keys.join(', ')], ['Login size', check.size.toLocaleString('en') + ' characters'],
      ['Answer', answerOf(check) + (check.status === null || check.mixed ? '' : ' ' + answers[check.meaning]), { pass: 'ok', fail: 'no', unproven: 'un' }[check.result]]);
    $('dl', detail).replaceChildren(...facts.map(([name, value, tone]) => el('div', '', el('dt', '', name), el('dd', tone, value))));
    if (shown) swap(detail);
  }
  $('#circuit').replaceChildren(rows[0], join, ...rows.slice(1));
  const first = result.checks.findIndex(({ id }) => id === text.focus);
  // A forged login can fail the app while all six checks pass.
  const open = result.checks.findIndex(check => check.result !== 'pass');
  choose(first >= 0 ? first : open < 0 ? 1 : open);
}

let downloads = [];
function render(data, sample) {
  const { result, text } = data, count = kind => result.checks.filter(check => check.result === kind).length;
  const ready = result.verdict === 'READY', file = sample ? '/api/sample' : '/api/own';
  const save = link('Save report', file + '.html', 'button');
  save.download = '';
  $('#save-json').href = file + '.json';
  if (hosted) {
    downloads.forEach(url=>URL.revokeObjectURL(url));
    downloads = [URL.createObjectURL(new Blob([data.html],{type:'text/html'})),
      URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}))];
    [save.href,$('#save-json').href] = downloads;
    save.download = 'quantumshift-sample.html';
    $('#save-json').download = 'quantumshift-sample.json';
  }
  const mine = hosted ? link(ready ? 'Plan the switch' : 'Choose another sample',ready ? '#/switch' : '#/check','button'+(ready ? ' primary' : '')) : link('Check my app', '#/check', 'button' + (ready ? ' primary' : ''));
  const actions = sample ? ready ? [mine, save] : [button('Test the updated sample', 'button primary', () => go(() => startSample('passes'))), mine, save]
    : ready ? [link('Plan the switch', '#/switch', 'button primary'), button('Run again', 'button', () => go(again)), save]
    : [button('Run again', 'button primary', () => go(again)), save];
  shown = null;
  hero(ready ? 'two' : 'break', pqBlock(pqBytes, 0.6, 1, 0, ready ? undefined : 1));
  head([result.name, hosted ? 'Hosted sample' : 'Test copy on this computer', 'Checked ' + when.format(new Date(result.at)).replace(' at ', ', ')], verdicts[result.verdict], text.headline, text.summary, actions);
  $('#tally').replaceChildren(...[['pass', 'passed'], ['fail', 'failed'], ['unproven', 'not proven']].map(([kind, word]) =>
    el('div', count(kind) ? results[kind][0] : 'quiet', icon(results[kind][0]), el('strong', '', String(count(kind))), el('span', '', word))));
  circuit(data);
  $('#attacks').hidden = !text.attacks?.length;
  $('#attack-rows').replaceChildren(...(text.attacks ?? []).map(attack => {
    const rule = link(attack.rule, attack.link);
    rule.target = '_blank';
    rule.rel = 'noreferrer';
    return el('li', '', el('div', '', el('b', '', attack.name), el('p', 'small', attack.text + (attack.fix ? ' ' + attack.fix : ''))), rule, mark(results[attack.result], 'result'));
  }));
  $('#unknown').hidden = !text.unknown?.length;
  $('#unknown-rows').replaceChildren(...(text.unknown ?? []).map(key => el('li', '', el('div', '', el('b', '', key.name), el('p', 'small', key.text)), mark(results[key.result], 'result'))));
  $('#first').hidden = !text.cause;
  $('#cause').textContent = text.cause ?? '';
  $('#fix-steps').replaceChildren(...text.steps.map(([title, more], i) => {
    const bar = el('i'), step = el('div', '', el('div', 'step-no', bar, el('b', '', String(i + 1))), el('h3', '', title), el('p', 'soft', more), text.focus === 'after' && more.startsWith('Or use one') ? link('See which libraries kept working', '#/libraries') : null);
    step.dataset.r = i * 2 + 1;
    bar.dataset.x = i * 4 + 4;
    return step;
  }));
  $('#warning').className = 'callout ' + (ready ? 'plain' : '');
  $('#warning span').textContent = text.warning;
  $('#fix-note').textContent = (sample ? 'Sample report. The app is made up, but the logins and answers are real. ' : '') + 'QuantumShift sees only the app’s answers, so the place where a login stops is the most likely one. The new list also holds a spare ' + (isRsa(result.alg) ? 'RSA' : result.alg) + ' key. A login signed with it shows whether the app uses that list.';
  $('#fix-body').hidden = false;
  shown = result;
}

function empty(title, summary, actions) {
  $('#fix-body').hidden = true;
  shown = null;
  hero('two', pqBlock(pqBytes, 0.6, 1, 0));
  head(['Report', hosted ? 'Hosted sample' : 'Test copy on this computer'], null, title, summary, actions);
}

export async function open(route) {
  const sample = hosted || route === 'sample', data = store[sample ? 'sample' : 'own'];
  if (data) { if (shown !== data.result) render(data, sample); return; }
  const mine = link(hosted ? 'Choose a sample' : 'Check my app', '#/check', 'button primary');
  if (!sample) return empty('No report yet', 'Run a check on your app first. The result and what to fix appear here.', [mine, link('See a sample report', '#/sample', 'button')]);
  empty('Making a sample report', 'QuantumShift is testing a made-up app that comes with it.', []);
  let problem = 'The sample stopped early.';
  try { for await (const event of checkEvents(sampleInput('breaks'))) void event; }
  catch (error) { problem = error.message; }
  if (location.hash !== '#/' + route) return;
  if (store.sample) render(store.sample, true);
  else empty('The sample could not run', problem, [mine]);
}
