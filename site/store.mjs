// What the local server knows: the test settings and the last result of each kind.
export const store = { settings: null, own: null, sample: null };
export const hosted = globalThis.document?.documentElement.hasAttribute('data-hosted') ?? false;
export const offline = hosted ? 'The demo is unavailable. Try again in a minute or download the local edition.' : 'QuantumShift is not answering. Start it again with npm start, then reload this page.';

export async function refresh() {
  if (hosted) { store.settings = {hosted:true}; return store; }
  const response = await fetch('/api/state');
  if (!response.ok) throw Error(offline);
  Object.assign(store, await response.json());
  return store;
}

// Sends a request and yields the events of the answer in order, as the server reports them.
export async function* eventsOf(path, input, signal) {
  let response;
  try {
    response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal });
  } catch (error) {
    throw signal?.aborted ? error : Error(offline);
  }
  if (!response.ok) {
    const problem = await response.json().catch(()=>null);
    throw Object.assign(Error(problem?.error || (response.status===429 ? 'Please wait a minute before running another demo.' : offline)), { form: response.status === 400 });
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) return;
    const lines = (rest + value).split('\n');
    rest = lines.pop();
    for (const line of lines) yield JSON.parse(line);
  }
}
export async function* checkEvents(input, signal) {
  if (hosted && !input.sample) throw Error('Use the local edition for your own app.');
  const slot = input.sample ? 'sample' : 'own';
  for await (const event of eventsOf('/api/check', hosted ? {sample:input.sample} : input, signal)) {
    if (event.type === 'keys') store[slot] = null;
    if (event.type === 'done') store[slot] = event.text ? { result: event.result, text: event.text, html:event.html } : null;
    yield event;
  }
}

export const sampleInput = kind => ({ name: 'Sample', sample: kind, mode: 'both', audience: 'my-app', claims: {}, type: 'JWT' });

// Attack-test a public key the person pasted. The key is sent to the local server
// on this computer, never anywhere else. On the hosted demo there is no server to
// read it, so the page offers the local edition instead.
export async function examineKey(text) {
  if (hosted) throw Error('Download the local edition to attack-test your own key. Your key never leaves your computer.');
  let response;
  try { response = await fetch('/api/examine-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }); }
  catch { throw Error(offline); }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Error(data?.error || offline);
  return data;
}

// The hosted demo attacks a built-in sample key, whose bytes travel with the site.
// It never reads a visitor's own key: only the sample id goes to the server.
export async function examineSample(id) {
  let response;
  try { response = await fetch('/api/examine-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sample: id }) }); }
  catch { throw Error(offline); }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Error(data?.error || offline);
  return data;
}

// Stops the sample app that is being checked and starts it again, as an update or a crash would.
export async function restartSample() {
  const response = await fetch('/api/restart-sample', { method: 'POST' });
  if (!response.ok) throw Error((await response.json()).error);
}
