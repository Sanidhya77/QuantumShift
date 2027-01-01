// Runs the setup steps and the six checks, and reports each event as it happens.
import { setTimeout as sleep } from 'node:timers/promises';
import { send } from './target.mjs';
import { attacks, attackVerdict, judgeAttack } from './attacks.mjs';
import { tryUnknown } from './unknown.mjs';
import { cookieLimit, expectation, judge, logins, meaning, reportPath, together, verdict } from './decide.mjs';

const round = started => Math.round(performance.now()-started);
class Stopped extends Error {}

// How often to ask, so that a run very likely reaches every process at least once: a miss is about 1 in 1,000
// if the computer picks a process at random. Some choose less evenly, so this is a strong hint and not a proof.
export const roundsFor = processes => processes>1 ? Math.ceil(processes*(Math.log(processes)+7)) : 1;
// Even for one process, the first sign of the new list is confirmed. It finds copies nobody mentioned.
const confirmations = 8, atOnce = 8;

// carry says where the login goes, see target.mjs. restart is given when QuantumShift started the app itself.
// It restarts the app and returns false if the app did not come back.
// attack adds the forged logins of attacks.mjs after the six checks. unknownKeys adds the made-up keys of unknown.mjs after those.
export async function* checkApp({target, issuer, mode='both', carry={}, processes=1, restart, attack=false, unknownKeys=false, wait={every:5000,limit:90000}, signal}) {
  const started = performance.now();
  const at = new Date().toISOString();
  const path = reportPath(target);
  const checks = [];
  // Milliseconds from publishing the new list until the app used it.
  let usedAfter = null, restarted = false;
  // 'works' or 'fails' if a normal login was refused and the other key order was tried too.
  let newKeyLast = null;
  // Stays null unless attack is set.
  let forged = null;
  // The same for unknownKeys.
  let unknown = null;
  const rounds = roundsFor(processes), {alg, newAlg, loginLength} = issuer;
  const event = (type,data) => ({type, at:round(started), ...data});
  const active = () => { if (signal?.aborted) throw new Stopped(); };
  const ask = async token => { active(); const answer = await send(target, token, {signal, carry}); active(); return answer; };
  // Sends one login several times on new connections and returns every answer.
  const askTimes = async (token,times) => {
    const answers = [];
    while (answers.length<times) answers.push(...await Promise.all(Array.from({length:Math.min(atOnce,times-answers.length)},()=>ask(token))));
    return answers;
  };
  const pause = async () => { try { await sleep(wait.every, undefined, {signal}); } catch { throw new Stopped(); } };
  const done = (outcome,setup) => event('done',{result:{version:1, at, path, mode, alg, newAlg, loginLength, carry, processes, verdict:outcome, setup, checks, ...(attack && {attacks:forged}), ...(unknownKeys && {unknown}), newKeyLast, usedAfter, restarted, ms:round(started), node:process.version}});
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
    async function* until(reason, step, limit=wait.limit) {
      const begin = performance.now();
      while (true) {
        if (yield* step()) return true;
        const waited = round(begin);
        if (waited>=limit) return false;
        yield event('waiting',{for:reason, fetched:issuer.wasRead(), waited, limit});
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
    // Each process reads the keys by itself, so some may need longer.
    let baseline;
    yield* until('first-list',async function*() {
      baseline = together(await askTimes((await issuer.login('rsa')).token, rounds));
      return !baseline.mixed;
    });
    if (baseline.mixed) return yield failed('MIXED',baseline.status);
    if (meaning(baseline)!=='accepted') return yield failed('LOGIN_REFUSED',baseline.status);
    yield event('setup',{step:'keys', status:baseline.status});

    // Fetching the new list is not enough: some apps fail to read it and carry on with the old one until they restart.
    // The app has moved on when it accepts the spare key, or when it no longer accepts the first one.
    let someOld = false, confirmed = false;
    // No answer, or one of these, usually means that the app is restarting.
    const refuses = answer => meaning(answer)!=='accepted' && ![null,502,503,504].includes(answer.status);
    const step = async function*() {
      const spare = await probe('spare');
      yield spare.event;
      if (!issuer.wasRead()) return false;
      if (spare.accepted) {
        const all = await askTimes((await issuer.login('spare')).token, Math.max(confirmations,rounds));
        someOld = all.some(refuses);
        confirmed = all.every(answer=>meaning(answer)==='accepted');
        return confirmed;
      }
      const usual = await probe('rsa');
      yield usual.event;
      if (!refuses(usual.answer)) return false;
      const all = await askTimes((await issuer.login('rsa')).token, rounds);
      someOld = all.some(answer=>meaning(answer)==='accepted');
      return all.every(refuses);
    };
    async function* movedOn(limit=wait.limit) {
      if (!restart) return yield* until('new-list',step,limit);
      // A restart is the harder test: the app forgets the old list, as it will after an update or a crash.
      restarted = true;
      yield event('restart',{});
      const back = await restart();
      active();
      yield event('restarted',{back});
      // An app that read the new list and then stopped has failed, and there is nobody to wait for.
      if (!back && issuer.wasRead()) return true;
      if (!back) throw Error('Your app did not start again after QuantumShift stopped it.');
      return yield* until('new-list',step,limit);
    }
    // Some libraries stop at the first key they do not know. They work if the new key is last, which is a quick fix.
    async function* tryLast() {
      confirmed = false;
      issuer.publishNew();
      yield event('order',{list:issuer.names()});
      if (restart) {
        const back = await restart();
        active();
        yield event('restarted',{back});
        if (!back) return issuer.wasRead() ? 'fails' : null;
      }
      // An app that remembers the refusal for longer is not worth another long wait.
      if (!(yield* until('new-list',step,Math.min(wait.limit,30000)))) return null;
      if (!confirmed) return 'fails';
      return meaning(together(await askTimes((await issuer.login('rsa')).token,Math.max(confirmations,rounds))))==='accepted' ? 'works' : 'fails';
    }

    // A refusal only counts while the app still accepts a good login, so one is sent before and after the forged ones.
    async function* attackAll(quantumToo) {
      const works = async () => meaning(together(await askTimes((await issuer.login('rsa')).token,rounds)))==='accepted';
      const found = [];
      forged = {verdict:'NOT_PROVEN', reason:null, checks:found};
      if (checks.find(({id})=>id==='after')?.result!=='pass' || !await works()) { forged.reason = 'NO_GOOD_LOGIN'; return; }
      const list = await issuer.strangerList();
      try {
        for (const {id} of attacks) {
          const tries = await issuer.forged(id,{quantumToo,listAddress:list.address}), answers = [];
          for (const {token} of tries) answers.push(await askTimes(token,rounds));
          const got = tries.map(({how},i)=>({how, status:(answers[i].find(answer=>meaning(answer)==='accepted') ?? answers[i].find(answer=>meaning(answer)!=='refused') ?? answers[i][0]).status, accepted:answers[i].some(answer=>meaning(answer)==='accepted')}));
          const one = {id, ...judgeAttack(answers,{fetched:id==='own-list' && list.wasRead()}), attempts:got};
          found.push(one); yield event('attack',{attack:one});
        }
      } finally { list.close(); }
      // An app that starts to refuse everything, for example after too many wrong logins, has proved nothing.
      if (!await works()) {
        forged.reason = 'STOPPED_ANSWERING';
        for (const one of found) if (one.result==='pass') { one.result = 'unproven'; one.reason = 'NO_GOOD_LOGIN'; }
      }
      forged.verdict = attackVerdict(found);
    }

    // One key list with these made-up keys in front of the known ones, or none of them as a control.
    async function* withUnknown(ids, limit) {
      confirmed = someOld = false;
      await issuer.publishUnknown(ids);
      yield event('keys',{list:issuer.names()});
      if (!(yield* movedOn(limit))) return {result:'unproven', reason:someOld ? 'SOME_OLD' : issuer.wasRead() ? 'NOT_USED' : 'OLD_LIST', status:null};
      const answer = together(await askTimes((await issuer.login('rsa')).token,rounds));
      if (answer.mixed || meaning(answer)!=='accepted') return {result:'fail', reason:answer.mixed ? 'MIXED' : 'REFUSED', status:answer.status};
      // The app refused logins for a moment and then recovered, without ever using the new list.
      return confirmed ? {result:'pass', reason:null, status:answer.status} : {result:'unproven', reason:'RECOVERED', status:answer.status};
    }
    async function* unknownAll() {
      const good = checks.find(({id})=>id==='after')?.result==='pass' && meaning(together(await askTimes((await issuer.login('rsa')).token,rounds)))==='accepted';
      if (!good) { unknown = {verdict:'NOT_PROVEN', reason:'NO_GOOD_LOGIN', together:null, checks:[]}; return; }
      let tries = 0;
      // The first list gets the full time. An app that is slower than this on the next ones is not worth several more long waits.
      unknown = yield* tryUnknown(ids=>withUnknown(ids,tries++ ? Math.min(wait.limit,45000) : wait.limit));
      for (const one of unknown.checks) yield event('unknown',{unknown:one});
    }

    let after, usesNewList = false, acceptsQuantum = false;
    for (const {id,kind} of logins) {
      if (id==='after') {
        // Exercise readers that stop at the first unfamiliar key.
        issuer.publishNew({newFirst:true});
        yield event('keys',{list:issuer.names()});
        const published = performance.now();
        usesNewList = yield* movedOn();
        if (confirmed && !restarted) usedAfter = round(published);
      }
      const expected = expectation(id,mode);
      if (id!=='before' && !usesNewList) {
        const check = {id, expected, status:null, meaning:null, result:'unproven', reason:someOld ? 'SOME_OLD' : issuer.wasRead() ? 'NOT_USED' : 'OLD_LIST'};
        checks.push(check); yield event('check',{check});
        continue;
      }
      const kinds = acceptsQuantum && (id==='expired' || id==='fake') ? [kind,kind+'-quantum'] : [kind];
      const attempts = [];
      for (const variant of kinds) {
        const login = await issuer.login(variant);
        yield event('sent',{id, alg:login.alg, kid:login.kid, signature:login.signature, size:login.token.length});
        const answer = together(await askTimes(login.token, rounds));
        if (carry.cookie && carry.cookie.length+login.token.length>cookieLimit) answer.dropped = true;
        if (id==='after') after = answer;
        const decision = judge(id, answer, mode, after);
        if (id==='quantum') acceptsQuantum = mode==='both' && decision.result==='pass';
        attempts.push({alg:login.alg, kid:login.kid, size:login.token.length, ...answer, ...decision});
      }
      const primary = attempts.find(a=>a.result==='fail') ?? attempts[0];
      const check = {id, expected, keys:issuer.names(), ...primary, ...(attempts.length>1 && {attempts})};
      // Refusals can reveal a lockout. They cannot demonstrate adoption if the old login recovers.
      if (id==='after' && !confirmed && check.result==='pass') {
        check.result = 'unproven';
        check.reason = 'RECOVERED';
        usesNewList = false;
      }
      checks.push(check); yield event('check',{check});
    }
    if (attack) yield* attackAll(acceptsQuantum);
    const second = checks.find(({id})=>id==='after');
    if (second.result==='fail' && !second.mixed) newKeyLast = yield* tryLast();
    if (unknownKeys) yield* unknownAll();
    yield done(verdict(checks,forged,unknown),null);
  } catch (error) {
    if (!(error instanceof Stopped) && !signal?.aborted) throw error;
    yield event('stopped',{});
  }
}
