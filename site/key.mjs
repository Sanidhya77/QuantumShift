// The "Attack your key" screen. Paste a public key, and the page shows whether a
// login signed with it could be forged, and whether it is quantum-safe. The key
// is read on this computer only. The block is built from the key's own bytes, and
// it cracks open when the key is broken.
import { $, el, icon, mark } from './dom.mjs';
import { COL, field } from './motion.mjs';
import { blocks } from './blocks.mjs';
import { examineKey, examineSample, hosted } from './store.mjs';

const view = () => $('[data-view=key]');
const samples = {
  weak: ['A weak key (close primes)', '/samples/weak-rsa.json'],
  pq: ['A quantum-safe key (ML-DSA-44)', '/samples/ml-dsa.json']
};
const chips = { BROKEN: ['no', 'Broken'], WEAK: ['no', 'Weak'], CLASSICAL: ['un', 'Not quantum-safe'], QUANTUM_SAFE: ['ok', 'Quantum-safe'] };
const severityMark = { broken: ['no', 'Broken'], warn: ['un', 'Weak'], note: ['un', 'Note'], ok: ['ok', 'Safe'] };
let drawings = [], started = false;

function keyBlock(host, digits, broken, safe) {
  const n = Math.max(2, Math.ceil(Math.cbrt(digits.length || 1)));
  const block = { bytes: digits || '0', size: [n, n, n], color: safe ? COL.pq : COL.rsa, cx: 0.5, level: 1, start: 0, ...(broken ? { crack: 1 } : {}) };
  return blocks(host, [block], { span: 20, host });
}

function clearDrawings() { for (const d of drawings) d.stop(); drawings = []; }

function renderKey(key) {
  const [tone, word] = chips[key.verdict];
  const card = el('article', 'key-card');
  const stage = el('div', 'key-block');
  const canvas = el('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const head = el('div', 'key-head',
    el('div', '', el('b', '', key.kind + (key.bits ? ' · ' + key.bits.toLocaleString('en') + ' bits' : '')), el('span', 'small', key.source)),
    mark([tone, word], 'chip ' + tone));
  const findings = el('ul', 'key-findings', ...key.findings.map(f => {
    const [m, w] = severityMark[f.severity];
    const row = el('li', 'key-finding ' + m, mark([m, w], 'result'), el('div', '', el('b', '', f.title), el('p', 'small', f.detail)));
    if (f.link) { const a = el('a', 'more', f.rule || 'Read more'); a.href = f.link; a.target = '_blank'; a.rel = 'noreferrer'; row.lastChild.append(a); }
    return row;
  }));
  card.append(head, stage, findings);
  if (key.forged) card.append(forgedBox(key.forged));
  // Draw the key's bytes as a block, cracked when the key is broken.
  requestAnimationFrame(() => { if (canvas.isConnected) drawings.push(keyBlock(canvas, key.digits, key.verdict === 'BROKEN', key.quantum === 'safe')); });
  return card;
}

function forgedBox(token) {
  const box = el('div', 'forged');
  const pre = el('pre', 'mono', token);
  pre.tabIndex = 0;
  const copy = el('button', 'more', 'Copy');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(token); copy.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(pre); copy.textContent = 'Press Ctrl+C'; }
    setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
  });
  const open = el('a', 'more', 'Open in jwt.io');
  open.href = 'https://jwt.io/#debugger-io?token=' + encodeURIComponent(token);
  open.target = '_blank';
  open.rel = 'noreferrer';
  box.append(
    el('p', '', el('b', '', 'A forged admin login, signed with a private key recovered from this public key.')),
    el('p', 'small', 'It verifies against the key you pasted. Anyone holding only your public key could sign this. Open it in jwt.io and paste your public key to see it accept.'),
    pre, el('div', 'forged-actions', copy, open));
  return box;
}

const run = text => display(examineKey(text), 'Attacking the key on this computer…');

// Runs one of the built-in sample keys on the hosted demo, where a visitor's own key stays on their computer.
function runSample(id) { display(examineSample(id), 'Attacking the sample key…'); }

async function display(pending, busy) {
  const result = $('#key-result'), status = $('#key-status'), button = $('#key-go');
  clearDrawings();
  status.textContent = busy;
  button.disabled = true;
  result.replaceChildren();
  try {
    const { verdict, keys } = await pending;
    status.textContent = { BROKEN: 'Broken. A login signed with this key can be forged.', WEAK: 'Weak. This key should be replaced.', CLASSICAL: 'Sound today, but not quantum-safe.', QUANTUM_SAFE: 'Quantum-safe.' }[verdict];
    result.append(...keys.map(renderKey));
    if (keys.some(k => k.quantum === 'classical' && k.verdict !== 'BROKEN' && k.verdict !== 'WEAK')) {
      const line = el('p', 'callout', icon('note'), el('span', '', 'Classical keys fall to a future quantum computer. '));
      const a = el('a', '', 'Plan a switch to ML-DSA-44');
      a.href = '#/switch';
      line.lastChild.append(a);
      result.append(line);
    }
    result.append(el('p', 'small key-note', 'QuantumShift read a public key only. A sound key here is not a security review of your whole system.'));
  } catch (error) {
    status.textContent = '';
    result.append(el('p', 'callout', icon('note'), el('span', '', error.message)));
  } finally { button.disabled = false; }
}

// The sample keys travel with the download. The server reads them from disk.
async function fillSample(path) {
  const area = $('#key-text');
  try { const response = await fetch(path); area.value = response.ok ? (await response.text()).trim() : ''; }
  catch { area.value = ''; }
  if (area.value) run(area.value);
}

export function open() {
  if (!started) {
    started = true;
    const v = view();
    field($('.field', v), 'scan');
    $('#key-form').addEventListener('submit', event => {
      event.preventDefault();
      const text = $('#key-text').value.trim();
      if (text) run(text);
    });
    // The samples work everywhere. Locally they fill the box from a file; on the hosted
    // demo the server attacks the same built-in key, so a visitor can try it without the download.
    for (const [id, [label, path]] of Object.entries(samples)) {
      const button = el('button', 'more', label);
      button.type = 'button';
      button.addEventListener('click', () => hosted ? runSample(id) : fillSample(path));
      $('#key-samples').append(button);
    }
    if (hosted) {
      $('#key-go').disabled = true;
      $('#key-text').disabled = true;
      $('#key-text').placeholder = 'Your own key is read only in the local edition, on your own computer.';
      $('#key-status').textContent = 'Pick a sample key to see it attacked. To test your own key, download the local edition — it never leaves your computer.';
    }
  }
}

export function close() { clearDrawings(); }
