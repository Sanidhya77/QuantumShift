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
  const event = (type,data) => ({type, at:round(started), ...data});
  const active = () => { if (signal?.aborted) throw new Stopped(); };
  const ask = async token => { active(); const answer = await send(target, token, {signal}); active(); return answer; };
  const pause = async () => { try { await sleep(wait.every, undefined, {signal}); } catch { throw new Stopped(); } };
  const done = (outcome,setup) => event('done',{result:{version:1, at, path, mode, verdict:outcome, setup, checks, ms:round(started), node:process.version}});
  const failed = (code,status) => done('SETUP',{code, status:status ?? null});

  try {
    issuer.begin(await issuer.newKey(),target.origin);
    yield event('keys',{list:issuer.names()});

    const bare = await ask();
    if (bare.problem==='offline') return yield failed('OFFLINE');
    yield event('setup',{step:'found', status:bare.status});
    if (meaning(bare)==='accepted') return yield failed('OPEN',bare.status);
    if (bare.status===404 || bare.status===405) return yield failed('NOT_FOUND',bare.status);
    if (meaning(bare)!=='refused') return yield failed('ANSWER',bare.status);
    yield event('setup',{step:'locked', status:bare.status});

    // Waits until the app has fetched the current list. Unknown key names make many apps fetch it again.
    async function* untilRead(reason, kinds, isRead) {
      const begin = performance.now();
      let answer;
      while (true) {
        for (const kind of kinds) {
          const {token,alg,kid} = await issuer.login(kind);
          answer = await ask(token);
          yield event('probe',{alg, kid, status:answer.status});
          if (isRead(answer)) return {read:true, answer};
        }
        const waited = round(begin);
        if (waited>=wait.limit) return {read:false, answer};
        yield event('waiting',{for:reason, waited, limit:wait.limit});
        await pause();
      }
    }

    // On a second run the app may still remember the RSA key. That counts only if the login works.
    const hasFirstList = answer => issuer.wasRead() || (issuer.wasEverRead() && meaning(answer)==='accepted');
    const first = yield* untilRead('first-list',['rsa','unlisted'],hasFirstList);
    if (!first.read) return yield failed('KEYS_NOT_READ',first.answer.status);
    const signIn = await issuer.login('rsa');
    const baseline = await ask(signIn.token);
    if (meaning(baseline)!=='accepted') return yield failed('LOGIN_REFUSED',baseline.status);
    yield event('setup',{step:'keys', status:baseline.status});

    let after, holdsNewList = false;
    for (const {id,kind} of logins) {
      if (id==='after') {
        issuer.publishBoth();
        yield event('keys',{list:issuer.names()});
        holdsNewList = (yield* untilRead('new-list',['quantum','unlisted'],issuer.wasRead)).read;
      }
      const expected = expectation(id,mode);
      if (id!=='before' && !holdsNewList) {
        const check = {id, expected, status:null, meaning:null, result:'unproven', reason:'OLD_LIST'};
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
