// What the local server knows: the test settings and the last result of each kind.
export const store = { settings: null, own: null, sample: null };
export const offline = 'QuantumShift is not answering. Start it again with npm start, then reload this page.';

export async function refresh() {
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
  if (!response.ok) throw Object.assign(Error((await response.json()).error), { form: response.status === 400 });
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
  const slot = input.sample ? 'sample' : 'own';
  for await (const event of eventsOf('/api/check', input, signal)) {
    if (event.type === 'keys') store[slot] = null;
    if (event.type === 'done') store[slot] = event.text ? { result: event.result, text: event.text } : null;
    yield event;
  }
}

export const sampleInput = kind => ({ name: 'Sample', sample: kind, mode: 'both', audience: 'my-app', claims: {}, type: 'JWT' });

// Stops the sample app that is being checked and starts it again, as an update or a crash would.
export async function restartSample() {
  const response = await fetch('/api/restart-sample', { method: 'POST' });
  if (!response.ok) throw Error((await response.json()).error);
}
