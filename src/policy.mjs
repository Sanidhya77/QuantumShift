import { expected } from './contract.mjs';

// Only symbolic claim names leave the adapter. Never copy an error or its payload.
export function rejectionClaim(error) {
  if (error.claim == null) return null;
  return ['iss','aud','exp'].includes(error.claim) ? error.claim : 'other';
}

export function alteredSignature(token) {
  const parts = token.split('.');
  parts[2] = (parts[2][0] === 'A' ? 'B' : 'A') + parts[2].slice(1);
  return parts.join('.');
}

// Enumerate owner-required observations independently of worker output.
export function rollbackChecks(rules,{rollbackAt}) {
  const checks = [];
  function add(name,at,firstRead=null,delivery=0,cohort=name) {
    checks.push({name,at,firstRead,delivery,cohort,expected:expected[name]});
  }
  for (const name of ['restored','prior','active','wrongIssuer','wrongAudience','changedSignature'])
    add(name,rollbackAt);
  for (const d of rules.deliverySeconds) {
    for (let t=0; t+d<=rules.lastWarmSecond; t++) {
      add('warm',t,t,d);
      for (const name of ['restored','prior','active']) add(name,rollbackAt,t,d);
    }
  }
  for (const [cohort,issued] of [['prior',-121],['active',rollbackAt-1],['restored',rollbackAt]]) {
    const expiry=issued+rules.lifetimeSeconds;
    add('beforeExpiry',expiry-1,null,0,cohort);
    add('expired',expiry,null,0,cohort);
  }
  return checks;
}

const controls = new Set(['wrongIssuer','wrongAudience','changedSignature','expired','expiryControl']);
const claimFor = check => check.expected === 'ERR_JWT_EXPIRED' ? 'exp' :
  check.name === 'wrongIssuer' ? 'iss' : check.name === 'wrongAudience' ? 'aud' : null;

function key(row) {
  const {name,at,cohort,firstRead,delivery,issuedAt,control}=row;
  return JSON.stringify({name,at,cohort,firstRead,delivery,issuedAt,control});
}

// Match by request identity, never by array length or adapter-provided expectations.
// Retain known mismatches even when other evidence is incomplete.
export function assessEvidence(checks,observations) {
  const required = new Map(checks.map(check=>[key(check),check]));
  if (required.size !== checks.length) throw Error('Duplicate required check');
  const seen = new Set(), missing = new Set(), rows = [];
  const policy = {required:checks.filter(x=>controls.has(x.name)).length,passed:0};
  for (const observation of observations) {
    const id = key(observation);
    const check = required.get(id);
    if (!check) {
      missing.add('Unexpected replay row');
      continue;
    }
    const duplicate = seen.has(id);
    if (duplicate) missing.add('Duplicate replay row');
    seen.add(id);
    const row = {...observation,...check};
    const {name,actual,status,layer,expected} = row;
    if (controls.has(name)) row.policyControl = true;
    const expectedClaim = claimFor(check);
    if (expectedClaim) row.expectedClaim = expectedClaim;
    const transport = actual === 'HTTP_431';
    const http = transport ? 431 : actual === 'accepted' ? 204 : 401;
    const observed = typeof actual === 'string' && actual.length > 0;
    const valid = observed && status === http && layer === (transport ? 'transport' : 'verification') &&
      (actual !== 'accepted' || row.identityMatch === true) &&
      (actual !== expected || !expectedClaim || row.claim != null);
    if (!valid) {
      missing.add('Invalid verification evidence for ' + name);
      if (!observed || actual === expected) continue;
    }
    if (actual === expected && (row.claim ?? null) !== expectedClaim) {
      row.code = actual;
      row.actual = 'wrong rejection claim';
    }
    if ('firstRead' in check && !transport &&
        (!Number.isInteger(row.lookups) || row.lookups < 0 || !['AB','ABC'].includes(row.ids) ||
         !Number.isInteger(row.installedAt) ||
         (name === 'warm' && row.installedAt !== row.firstRead + row.delivery))) {
      missing.add('Invalid consumer evidence for ' + name);
      if (row.actual === expected) continue;
    }
    if (!duplicate && valid && row.policyControl && row.actual === expected) policy.passed++;
    rows.push(row);
  }
  for (const [id,check] of required) {
    if (!seen.has(id)) missing.add('Missing replay row for ' + check.name);
  }
  return {rows,policy,missing:[...missing]};
}
