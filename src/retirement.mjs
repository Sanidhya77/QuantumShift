import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { decision, expected } from './contract.mjs';
import { assessEvidence } from './policy.mjs';
import { preview } from './proposal.mjs';
import { replayRetirement } from './retirement-replay.mjs';

const second = z.int().min(0).max(87000);
const optional = type => type.nullish().transform(v=>v??null);
const owner = z.strictObject({
  version:z.literal(1), target:z.literal('ML-DSA-44'),
  direction:z.enum(['forward','rollback']), mode:z.enum(['planned','revoke']),
  lastIssuedAt:optional(second), lifetimeSeconds:optional(z.int().min(600).max(86400)),
  deadline:optional(second)
});
const plan = z.strictObject({version:z.literal(1), retireAt:second});

export function retirementInputs(contract,proposal) {
  const rules=owner.parse(contract), change=plan.parse(proposal);
  const first=rules.direction==='forward'?0:60;
  const last=rules.lastIssuedAt;
  if(last!==null && (last<first || last>=first+120))
    throw new RangeError('Use 1 to 120 issuance seconds.');
  const missing=['lastIssuedAt','lifetimeSeconds','deadline'].filter(k=>rules[k]===null);
  return {rules,change,first,missing};
}

// Each row names a request and its owner-required result. The adapter separately
// applies the proposal. The overlap control never determines the expected verdict.
function probes(rules,change,first) {
  const {lastIssuedAt:last,lifetimeSeconds:ttl,mode}=rules;
  const at=change.retireAt, expiry=last+ttl, switchAt=last+1;
  const denied='ERR_JOSE_ALG_NOT_ALLOWED', expired='ERR_JWT_EXPIRED';
  const revoked=mode==='revoke';
  const requests=[];
  function add(name,issuedAt,time,expected,control=false){
    requests.push({name,issuedAt,at:time,expected,control});
  }
  add('beforeSwitch',last,last,'accepted');
  add('atSwitch',last,switchAt,revoked?denied:'accepted');
  for(let i=first;i<=last;i++){
    const valid=at<i+ttl;
    add('overlap',i,at,valid?'accepted':expired,true);
    add('cutoff',i,at,valid&&!revoked?'accepted':denied);
  }
  add('finalValid',last,expiry-1,revoked?denied:'accepted');
  add('expiryControl',last,expiry,expired,true);
  add('atExpiry',last,expiry,revoked||at<=expiry?denied:expired);
  add('incoming',at,at,'accepted');
  for(const name of ['wrongAudience','wrongIssuer','changedSignature']) add(name,at,at,expected[name]);
  return requests;
}

async function verify({rules,change,first,missing}) {
  const {lastIssuedAt:last,deadline}=rules;
  const at=change.retireAt;
  const rows=[];
  let controls=null;
  function policy(name,expected,actual) {
    rows.push({name,at,expected,actual,layer:'policy'});
  }
  if(deadline!==null && at>deadline) policy('deadline','within deadline','late');
  if(last!==null && at<=last) policy('order','after last issuance','still signing');
  if(last!==null && rules.mode==='revoke' && at>last+1)
    policy('revocation','at switch','late');
  if(!missing.length && at>last){
    const requests=probes(rules,change,first);
    const observations=await replayRetirement(rules,change,requests.map(({expected,...request})=>request));
    const evidence=assessEvidence(requests,observations);
    controls=evidence.policy;
    missing.push(...evidence.missing);
    rows.push(...evidence.rows);
  }
  const count=(name,predicate)=>rows.filter(x=>x.name===name && predicate(x)).length;
  const result={version:1,scenario:'retirement',node:process.version,clock:'controlled',
    rules,change,first,missing,rows,policy:controls,...decision(rows,missing),
    lost:count('cutoff',x=>x.expected==='accepted' && x.actual!=='accepted'),
    expired:count('overlap',x=>x.actual==='ERR_JWT_EXPIRED'),
    sessions:count('cutoff',()=>true)};
  const hash=createHash('sha256').update(JSON.stringify(result));
  for(const file of ['retirement.mjs','retirement-replay.mjs','contract.mjs','policy.mjs','proposal.mjs','../package-lock.json']){
    const source=await readFile(new URL(file,import.meta.url),'utf8');
    hash.update(source.replaceAll('\r\n','\n'));
  }
  return {...result,id:hash.digest('hex').slice(0,20)};
}

async function suggest(original) {
  const {rules,change,verdict,missing,rows}=original;
  const evidence={reviewId:original.id};
  const stop=(status,reason)=>({status,reason,evidence});
  if(missing.length) return stop('incomplete','Complete the missing evidence before changing the schedule. '+missing.join(', ')+'.');
  if(verdict==='READY') return stop('unchanged','All required checks passed. No change proposed.');
  if(rules.mode==='revoke') return stop('policy','Immediate revocation requires retirement at the switch. Never extend trust.');
  const expiry=rules.lastIssuedAt+rules.lifetimeSeconds;
  Object.assign(evidence,{lastIssuedAt:rules.lastIssuedAt,lifetimeSeconds:rules.lifetimeSeconds,
    earliest:expiry,deadline:rules.deadline,lost:original.lost});
  if(expiry>rules.deadline) return stop('deadline','Last expiry at '+expiry+' s exceeds the owner deadline of '+rules.deadline+' s. Resolve the conflict with the owner.');
  const failures=rows.filter(x=>x.actual!==x.expected);
  if(!failures.length || !failures.every(x=>x.expected==='accepted' && x.actual==='ERR_JOSE_ALG_NOT_ALLOWED'))
    return stop('unsupported','The observed failures do not support a timing-only correction.');
  const first=failures[0];
  evidence.first={row:rows.indexOf(first)+1,issuedAt:first.issuedAt,at:first.at,status:first.status,actual:first.actual};
  const candidate=await verify(retirementInputs(rules,{...change,retireAt:expiry}));
  return preview(original,candidate,'retireAt',expiry,'Row '+evidence.first.row+' denied a session issued at '+
    first.issuedAt+' s. The last issuance at '+rules.lastIssuedAt+' s plus '+rules.lifetimeSeconds+
    ' s of validity gives '+expiry+' s. The retest preserved the final valid second and checked expiry.',evidence);
}

export async function retirement(contract,proposal) {
  const original=await verify(retirementInputs(contract,proposal));
  return {original,advice:await suggest(original)};
}
