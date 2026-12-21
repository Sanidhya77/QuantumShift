import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { expand, label } from './reference.mjs';

const frozen = {
  'profiles.json':'8be187671396d73ab850ca9276e575080cb48a6dd2b09f29954f7caeb8d32bde',
  'labels.json':'1dab53f436f1b4ec53a6f7c5bdd2ebc7e4bf10e01d90f747bc1f518fd960c9e3',
  'reference.mjs':'f07c95fa01b9ff0ed302be74380d3183124ce59cb5a9ad933241f017ba4cc60b',
  'PROTOCOL.md':'202174cf59b6d011848980d461dd31c0a5d2c1bc68874203f6754a404288ec9c'
};

export function loadCases() {
  const files = {};
  for (const [file, pin] of Object.entries(frozen)) {
    const content = readFileSync(new URL(file, import.meta.url),'utf8').replaceAll('\r\n','\n');
    if (createHash('sha256').update(content).digest('hex') !== pin)
      throw Error('Q8 freeze 05949fb changed in ' + file);
    files[file] = content;
  }
  const cases = expand(JSON.parse(files['profiles.json']));
  const labels = JSON.parse(files['labels.json']);
  if (new Set(cases.map(c=>c.id)).size !== cases.length || !equal(cases.map(label),labels))
    throw Error('Q8 reference disagrees with frozen labels');
  return cases.map((c,i)=>({...c, expected:labels[i]}));
}

export function baselines({owner, plan:{rollbackAt:t}}, startup) {
  const {intermediarySeconds:i, resolverSeconds:r, cooldownSeconds:c,
    lastWarmSecond:w, deliverySeconds:delays, lastAllowedRollback:limit} = owner;
  const gate = pass => c === null || w > t ? 'INCOMPLETE' : t <= limit && pass ? 'READY' : 'BLOCKED';
  const retry = Math.min(r,c);
  const lastStale = Math.max(...delays.map(d=>Math.min(w,i-2+d)));
  return {
    startup:gate(startup),
    checklist:gate(startup && t > Math.max(i,r,c)),
    sum:gate(t >= i+r),
    undelayed:gate(t >= i+retry),
    delayAware:gate(t >= i+retry+Math.max(...delays)),
    schedule:gate(t >= lastStale+retry)
  };
}

const controls = {
  wrongIssuer:'ERR_JWT_CLAIM_VALIDATION_FAILED',
  wrongAudience:'ERR_JWT_CLAIM_VALIDATION_FAILED',
  changedSignature:'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
  expired:'ERR_JWT_EXPIRED'
};
const failure = 'ERR_JWKS_NO_MATCHING_KEY';
const key = (sent,d,name,cohort=name) => [sent,d,name,cohort].join('/');

// Reconstruct the required rows independently. Duplicate histories cannot replace missing ones.
function requiredRows({owner, expected}) {
  const required = new Map();
  if (expected.verdict === 'INCOMPLETE') return required;
  for (const name of ['prior','active','restored','wrongIssuer','wrongAudience','changedSignature'])
    required.set(key(null,0,name),controls[name] ?? 'accepted');
  for (const cohort of ['prior','active','restored']) {
    required.set(key(null,0,'beforeExpiry',cohort),'accepted');
    required.set(key(null,0,'expired',cohort),controls.expired);
  }
  for (const d of owner.deliverySeconds) {
    for (let sent=0; sent+d<=owner.lastWarmSecond; sent++) {
      for (const name of ['warm','prior','active','restored'])
        required.set(key(sent,d,name),'accepted');
    }
  }
  for (const [sent,d] of expected.misses) required.set(key(sent,d,'restored'),failure);
  return required;
}

export function inspect(input, review) {
  const {owner, plan, expected} = input;
  const required = requiredRows(input);
  const problems = new Set();
  const check = (ok, what) => { if (!ok) problems.add(what); };
  check(equal(owner,review.rules) && equal(plan,review.change),'input');
  check(review.verdict === expected.verdict,'verdict');
  check(review.histories === (expected.histories ?? 0),'histories');
  check(Boolean(review.missing.length) === (expected.verdict === 'INCOMPLETE'),'missing');
  let grants = 0, denials = 0, deadlines = 0, startupRows = 0, startupPass = true;
  const misses = [];
  for (const row of review.rows) {
    const {firstRead:s, delivery:d, name, cohort, actual, status} = row;
    if (name === 'deadline') {
      deadlines++;
      check(row.layer === 'policy' && actual === 'late' && row.at === plan.rollbackAt,'deadline row');
      continue;
    }
    const id = key(s,d,name,cohort);
    const wanted = required.get(id);
    check(required.delete(id),'extra or duplicate row');
    const issued = {prior:-121,active:plan.rollbackAt-1,restored:plan.rollbackAt};
    const expiry = issued[cohort]+owner.lifetimeSeconds;
    const at = name === 'warm' ? s : name === 'beforeExpiry' ? expiry-1 :
      name === 'expired' ? expiry : plan.rollbackAt;
    check(row.at === at,'event time');
    if (name === 'warm') check(row.installedAt === s+d,'installation time');
    const policy = controls[name] ?? 'accepted';
    const http = actual === 'accepted' ? 204 : 401;
    check(row.expected === policy && actual === wanted && status === http,'login outcome');
    if (policy !== 'accepted' && actual === 'accepted') grants++;
    if (policy === 'accepted' && actual !== 'accepted') denials++;
    if (s === null || (s === 0 && d === 0)) {
      startupRows++;
      if (actual !== policy || status !== http) startupPass = false;
    }
    if (name === 'restored' && actual === failure) {
      misses.push([s,d]);
      check(row.lookups === 0 && row.ids === 'AB' && row.installedAt === s+d,'denial evidence');
    }
  }
  check(!required.size,'missing row');
  check(deadlines === Number(expected.late ?? false),'deadline');
  check(grants === review.grants && denials === review.denials,'counts');
  misses.sort(([s,d],[t,e])=>s+d-t-e || d-e);
  check(equal(misses,expected.misses ?? []),'denial set');
  return {verdict:review.verdict, histories:review.histories, grants, denials, misses,
    late:deadlines > 0, startup:startupRows === 16 && startupPass, problems:[...problems]};
}

export function score(input, review, suggestion) {
  const {id, owner, expected, plan} = input;
  const {startup, ...observed} = inspect(input,review);
  const predictions = {...baselines(input,startup), replay:observed.verdict};
  const {candidate} = suggestion;
  const feasible = expected.misses?.length > 0 && expected.firstAllowedPass !== null;
  const unnecessary = Boolean(candidate || suggestion.diff) && expected.verdict !== 'BLOCKED';
  const problems = [...observed.problems];
  if (unnecessary) problems.push('unnecessary edit');
  if (Boolean(suggestion.diff) !== Boolean(candidate)) problems.push('unpaired edit');
  let retest = null;
  if (candidate) {
    const at = candidate.change.rollbackAt;
    if (!Number.isInteger(at) || at <= plan.rollbackAt || at > owner.lastAllowedRollback ||
        !expected.misses?.length) problems.push('unsupported edit');
    else {
      const revised = {id,owner,plan:{version:1,rollbackAt:at}};
      const target = label(revised);
      const result = inspect({...revised,expected:target},candidate);
      problems.push(...result.problems.map(problem=>'retest ' + problem));
      retest = {at, verdict:result.verdict, histories:result.histories, denials:result.denials,
        grants:result.grants, extraSeconds:feasible && result.verdict === 'READY' ? at-expected.firstAllowedPass : null};
    }
  }
  const missedRepair = feasible && retest?.verdict !== 'READY';
  if (missedRepair) problems.push('missed feasible repair');
  return {id, expected:expected.verdict, predictions, histories:observed.histories,
    grants:observed.grants, denials:observed.denials, misses:observed.misses, late:observed.late,
    unnecessary, missedRepair, retest, problems};
}

export function summarize(rows) {
  const count = predicate => rows.filter(predicate).length;
  const methods = {};
  for (const method of Object.keys(rows[0].predictions)) {
    const predicted = row => row.predictions[method];
    methods[method] = {
      matched:count(row=>predicted(row) === row.expected),
      missedBlocks:count(row=>row.expected === 'BLOCKED' && predicted(row) === 'READY'),
      incorrectBlocks:count(row=>row.expected === 'READY' && predicted(row) === 'BLOCKED'),
      incomplete:count(row=>predicted(row) === 'INCOMPLETE')
    };
  }
  const sum = (records,field) => records.reduce((n,r)=>n+(r[field] ?? 0),0);
  const totals = records => ({histories:sum(records,'histories'),grants:sum(records,'grants'),denials:sum(records,'denials')});
  const edits = rows.flatMap(row=>row.retest ? [row.retest] : []);
  return {plans:rows.length, methods, submitted:totals(rows),
    assistance:{edits:edits.length, ready:edits.filter(r=>r.verdict==='READY').length,
      blocked:edits.filter(r=>r.verdict==='BLOCKED').length, unnecessary:count(r=>r.unnecessary),
      missedRepairs:count(r=>r.missedRepair), extraSeconds:sum(edits,'extraSeconds'), ...totals(edits)},
    disagreements:rows.filter(row=>row.problems.length).map(row=>row.id)};
}
