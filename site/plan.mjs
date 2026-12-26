// The switch plan. Pure functions of two times in minutes: how long apps keep the key list, and how long a login lasts.
export const cacheTimes = [1, 5, 10, 15, 30, 60, 120, 360, 720, 1440];
export const loginTimes = [5, 10, 15, 30, 60, 120, 240, 480, 720, 1440, 2880, 10080];

export function moments(cache, life) {
  return { add: 0, sign: cache, remove: cache + life, clean: cache + life + cache };
}

// What is true at one minute of the plan.
export function stateAt(cache, life, minute) {
  const { sign, remove, clean } = moments(cache, life);
  return {
    stage: minute < 0 ? 0 : minute < sign ? 1 : minute < remove ? 2 : 3,
    signer: minute < sign ? 'rsa' : 'pq',
    fakes: minute < remove ? 'work' : minute < clean ? 'ending' : 'refused'
  };
}

// The drawing gives each stage enough room, so its scale is not even. These two functions undo each other.
const start = 12, end = 80;
export const signAt = (cache, life) => start + Math.max(15, Math.min(50, (end - start) * cache / (cache + life)));
function points(cache, life) {
  const { sign, remove } = moments(cache, life), before = Math.max(10, Math.min(120, life / 3)), after = cache * 1.25;
  return [[0, -before], [start, 0], [signAt(cache, life), sign], [end, remove], [100, remove + after]];
}
function along(list, from, to, value) {
  if (value <= list[0][from]) return list[0][to];
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    if (value <= b[from]) return a[to] + (b[to] - a[to]) * (value - a[from]) / (b[from] - a[from]);
  }
  return list.at(-1)[to];
}
export const placeOf = (cache, life, minute) => along(points(cache, life), 1, 0, minute);
export const minuteAt = (cache, life, place) => along(points(cache, life), 0, 1, place);

export function duration(minutes) {
  const days = Math.floor(minutes / 1440), hours = Math.floor(minutes % 1440 / 60), rest = minutes % 60;
  if (minutes < 60) return minutes + ' min';
  return [days && days + (days === 1 ? ' day' : ' days'), hours && hours + (hours === 1 ? ' hour' : ' hours'), rest && rest + ' min'].filter(Boolean).join(' ');
}
// The sample day starts at 10:00.
export function clock(minute) {
  const total = 600 + Math.floor(minute + 1e-6), day = Math.floor(total / 1440), time = total - day * 1440;
  return { time: String(Math.floor(time / 60)).padStart(2, '0') + ':' + String(time % 60).padStart(2, '0'), day: day ? 'day ' + (day + 1) : '' };
}
export const clockText = minute => { const { time, day } = clock(minute); return day ? time + ' on ' + day : time; };

export function steps(cache, life) {
  const { sign, remove, clean } = moments(cache, life);
  return [
    { title: 'Add the new key', at: 0, text: 'Publish it beside the RSA key. Keep signing with RSA.', back: 'remove the new key. No login uses it yet.', easy: true },
    { title: 'Sign with the new key', at: sign, text: 'By now every app should have fetched both keys.', back: 'sign with RSA again, and keep both keys published.', easy: true },
    { title: 'Remove the RSA key', at: remove, text: 'The last RSA login has expired by this time. Apps may remember the RSA key until ' + clockText(clean) + '.', back: 'publish the RSA key again, then wait ' + duration(cache) + ' before signing with it.', easy: false }
  ];
}

export const count = number => number.toLocaleString('en-US');
// What one test of the plan showed, as a tone, a title and a line of text.
const invalid = n => count(n) + ' invalid login' + (n===1 ? '' : 's') + ' accepted';
export function outcome({ refused, logins, from, to, wronglyAccepted }) {
  if (wronglyAccepted) return ['no', invalid(wronglyAccepted), count(refused) + ' valid logins refused out of ' + count(logins)];
  if (!refused) return ['ok', 'No login was refused', count(logins) + ' logins tested'];
  const span = clockText(from) === clockText(to) ? 'At ' + clockText(from) : 'From ' + clockText(from) + ' to ' + clockText(to);
  return ['no', count(refused) + ' logins refused', span + ', out of ' + count(logins) + ' tested'];
}
function testText({ at, cache, scenarios }) {
  const names = { plan: 'As planned', longer: 'If the apps remember the key list for ' + duration(cache * 2), nowait: 'With no waiting' };
  return `
## Test of this plan

Tested on ${at.slice(0, 10)} with twelve model apps, real test keys and a clock that runs fast. It did not test your own apps.

${scenarios.map(({ id, refused, logins, wronglyAccepted }) => '- ' + names[id] + ': ' + (refused ? count(refused) + ' of ' + count(logins) + ' logins were refused' : 'none of ' + count(logins) + ' logins was refused') + (wronglyAccepted ? ', ' + invalid(wronglyAccepted) : '')).join('\n')}
`;
}

/* `test` is the result of a test with the same two times, if there is one. */
export function markdown(cache, life, test = null) {
  const { sign, remove, clean } = moments(cache, life);
  const after = [0, sign, remove];
  return `# Plan to switch logins to a quantum-safe key

This is an estimate from two numbers. QuantumShift has not tested these times on your setup.

- Apps keep the key list for up to ${duration(cache)}
- A login lasts up to ${duration(life)}

Before step 1, run "Check my app" on a test copy of every app that reads your keys.
Add a few minutes to each wait if your servers' clocks differ.

${steps(cache, life).map(({ title, text, back }, i) => `## Step ${i + 1}: ${title}

When: ${i ? duration(after[i]) + ' after step 1' : 'when every app has passed the check'}

${i === 2 ? 'The last RSA login has expired by this time. Look in your logs for RSA logins before you remove the key.' : text}

Way back: ${back}
`).join('\n')}
## After step 3

An app may remember the RSA key for up to ${duration(cache)}. Until ${duration(clean)} after step 1, a fake RSA login could still work if RSA were broken.
${test?.cache===cache && test.life===life ? testText(test) : ''}`;
}
