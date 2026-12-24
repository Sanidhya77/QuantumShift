// Runs the setup steps and the six checks, and reports each event as it happens.
import { setTimeout as sleep } from 'node:timers/promises';
import { send } from './target.mjs';
import { expectation, judge, logins, meaning, verdict } from './decide.mjs';

const round = started => Math.round(performance.now()-started);
class Stopped extends Error {}

export async function* checkApp({target, issuer, mode='both', wait={every:5000,limit:90000}, signal}) {
  const started = performance.now();
  const at = new Date().toISOString();
  const path = target.pathname;
  const checks = [];
  // Milliseconds from publishing the new list until the app used it.
  let usedAfter = null;
  const event = (type,data) => ({type, at:round(started), ...data});
  const active = () => { if (signal?.aborted) throw new Stopped(); };
  const ask = async token => { active(); const answer = await send(target, token, {signal}); active(); return answer; };
  const pause = async () => { try { await sleep(wait.every, undefined, {signal}); } catch { throw new Stopped(); } };
  const done = (outcome,setup) => event('done',{result:{version:1, at, path, mode, verdict:outcome, setup, checks, usedAfter, ms:round(started), node:process.version}});
  const failed = (code,status) => done('SETUP',{code, status:status ?? null});

  try {
    await issuer.begin(target.origin);
    yield event('keys',{list:issuer.names()});

    const bare = await ask();
    if (bare.problem==='offline') return yield failed('OFFLINE');
    yield event('setup',{step:'found', status:bare.status});
    if (meaning(bare)==='accepted') return yield failed('OPEN',bare.status);
    if (bare.status===404 || bare.status===405) return yield failed('NOT_FOUND',bare.status);
    if (meaning(bare)!=='refused') return yield failed('ANSWER',bare.status);
    yield event('setup',{step:'locked', status:bare.status});

    const probe = async kind => {
      const {token,alg,kid} = await issuer.login(kind);
      const answer = await ask(token);
      return {answer, accepted:meaning(answer)==='accepted', event:event('probe',{alg, kid, status:answer.status})};
    };
    // Repeats a step until it returns true, the time is up or the run is stopped.
    async function* until(reason, step) {
      const begin = performance.now();
      while (true) {
        if (yield* step()) return true;
        const waited = round(begin);
        if (waited>=wait.limit) return false;
        yield event('waiting',{for:reason, fetched:issuer.wasRead(), waited, limit:wait.limit});
        await pause();
      }
    }

    // Unknown key names make many apps fetch the list again.
    let first;
    const hasFirstList = yield* until('first-list',async function*() {
      for (const kind of ['rsa','unlisted']) {
        first = await probe(kind);
        yield first.event;
        // On a second run the app may still remember the RSA key. That counts only if the login works.
        if (issuer.wasRead() || (issuer.wasEverRead() && first.accepted)) return true;
      }
    });
    if (!hasFirstList) return yield failed('KEYS_NOT_READ',first.answer.status);
    const signIn = await issuer.login('rsa');
    const baseline = await ask(signIn.token);
    if (meaning(baseline)!=='accepted') return yield failed('LOGIN_REFUSED',baseline.status);
    yield event('setup',{step:'keys', status:baseline.status});

    // Fetching the new list is not enough: some apps fail to read it and carry on with the old one until they restart.
    // The app has moved on when it accepts the spare RSA key, or when it no longer accepts the first one.
    const movedOn = () => until('new-list',async function*() {
      const spare = await probe('spare');
      yield spare.event;
      if (!issuer.wasRead()) return false;
      if (spare.accepted) return true;
      const usual = await probe('rsa');
      yield usual.event;
      // No answer, or one of these, usually means that the app is restarting.
      return !usual.accepted && ![null,502,503,504].includes(usual.answer.status);
    });

    let after, usesNewList = false;
    for (const {id,kind} of logins) {
      if (id==='after') {
        issuer.publishNew();
        yield event('keys',{list:issuer.names()});
        const published = performance.now();
        usesNewList = yield* movedOn();
        if (usesNewList) usedAfter = round(published);
      }
      const expected = expectation(id,mode);
      if (id!=='before' && !usesNewList) {
        const check = {id, expected, status:null, meaning:null, result:'unproven', reason:issuer.wasRead() ? 'NOT_USED' : 'OLD_LIST'};
        checks.push(check); yield event('check',{check});
        continue;
      }
      const login = await issuer.login(kind);
      yield event('sent',{id, alg:login.alg, kid:login.kid, signature:login.signature, size:login.token.length});
      const answer = await ask(login.token);
      if (id==='after') after = answer;
      const {meaning:got, result} = judge(id, answer, mode, after);
      const check = {id, expected, alg:login.alg, kid:login.kid, keys:issuer.names(), size:login.token.length,
        status:answer.status, ...(answer.problem && {problem:answer.problem}), meaning:got, result, ms:answer.ms};
      checks.push(check); yield event('check',{check});
    }
    yield done(verdict(checks),null);
  } catch (error) {
    if (!(error instanceof Stopped) && !signal?.aborted) throw error;
    yield event('stopped',{});
  }
}
