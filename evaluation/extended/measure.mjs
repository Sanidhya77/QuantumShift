import { isDeepStrictEqual as equal } from 'node:util';
import { verify } from '../../src/review.mjs';
// Preserve the historical benchmark. The paired evaluation runs both assistants.
import { suggest } from '../assistance/baseline.mjs';
import { retirement } from '../../src/retirement.mjs';
import { compatibility } from '../../src/compatibility.mjs';
import { score, summarize } from '../q8/score.mjs';
import previous from '../../challenge/q8-results.json' with {type:'json'};

const verdict=pass=>pass?'READY':'BLOCKED';
const check=(row,ok,message)=>{if(!ok)row.problems.push(message);};
const controls=(review,n)=>review.verdict==='INCOMPLETE' ? review.policy===null :
  review.policy?.passed===n && review.policy.required===n && !review.missing.length;

function observation(input,predictions,grants,denials) {
  return {id:input.id,expected:input.expected,predictions,grants,denials,problems:[]};
}

export function checkTrace(row,review,trace) {
  const samples=trace.filter(x=>Number(x.delay)===review.change.rollbackAt);
  check(row,samples.length===75 && new Set(samples.map(x=>x.warm)).size===75,'trace coverage');
  for(const sample of samples) {
    const history=review.rows.filter(x=>x.firstRead===Number(sample.warm) && x.delivery===0);
    const warm=history.find(x=>x.name==='warm');
    const request=history.find(x=>x.name==='restored');
    check(row,warm?.ids===sample.first && request?.status===Number(sample.status) &&
      request?.actual===(sample.reason||'accepted') && request?.lookups===Number(sample.lookups) &&
      request?.ids===sample.seen,'trace second '+sample.warm);
  }
}

async function timing(inputs,trace) {
  const rows=[];
  for(const input of inputs) {
    const original=await verify(input.owner,input.plan);
    const advice=await suggest(original);
    const row=score(input,original,advice);
    check(row,controls(original,6) && (!advice.candidate || controls(advice.candidate,6)),'policy controls');
    if(trace && ['d0-75','d0-90'].includes(input.id)) checkTrace(row,original,trace);
    rows.push(row);
  }
  if(!trace) {
    const identical=equal(previous.rows,rows) && equal(previous.summary,summarize(rows));
    check(rows[0],identical,'Q8 scorecard drift');
  }
  return rows;
}

async function retire(inputs) {
  const rows=[];
  for(const input of inputs) {
    const {original:r,advice:{candidate:c}}=await retirement(input.owner,input.plan);
    const row=observation(input,{...input.predictions,replay:r.verdict},r.grants,r.denials);
    const lost=r.rows.filter(x=>x.name==='cutoff' && x.expected==='accepted' && x.actual!=='accepted');
    row.lost=r.lost;
    check(row,equal(lost.map(x=>x.issuedAt),input.lost) && row.lost===input.lost.length,'cutoff set');
    check(row,r.grants===input.grants && r.denials===row.lost+Number(row.lost>0),'unexpected decisions');
    check(row,controls(r,4) && r.sessions===(input.expected==='INCOMPLETE'?0:60),'coverage');
    row.unnecessary=Boolean(c && input.expected!=='BLOCKED');
    row.missedRepair=input.earliest!==null && c?.verdict!=='READY';
    check(row,Boolean(c)===(input.earliest!==null) && !row.missedRepair,'repair eligibility');
    row.retest=null;
    if(c) {
      const at=c.change.retireAt;
      row.retest={at,verdict:c.verdict,grants:c.grants,denials:c.denials,extraSeconds:at-input.earliest};
      check(row,equal(c.rules,r.rules) && at>=input.earliest && at<=r.rules.deadline &&
        controls(c,4) && !c.lost && !c.grants && !c.denials,'retest');
    }
    rows.push(row);
  }
  return rows;
}

async function transport(inputs) {
  const batches=new Map(), rows=[];
  for(const input of inputs) {
    const {profile,cap,alg,mode,route}=input;
    const batch=profile+'/'+cap;
    if(!batches.has(batch)) batches.set(batch,await compatibility({scenario:'size',profile,cap}));
    const report=batches.get(batch);
    const matches=report.rows.filter(x=>x.probe==='login' && x.alg===alg && x.mode===mode && x.route===route);
    const request=matches[0];
    const accepted=request?.status===204 && request.entered && request.actual==='accepted';
    const blocked=request?.status===431 && !request.entered && request.actual==='HTTP_431';
    const row=observation(input,{...input.predictions,replay:verdict(accepted)},0,Number(!accepted));
    check(row,matches.length===1 && (accepted || blocked),'HTTP observation');
    check(row,request?.bytes===input.bytes && request.fieldBytes===input.fieldBytes &&
      request.pathBytes===input.pathBytes,'archived byte counts');
    const negative=report.rows.filter(x=>x.probe!=='login');
    check(row,report.controlsReady && equal(negative.map(x=>[x.probe,x.status,x.actual]),
      [['expiry',401,'ERR_JWT_EXPIRED'],['audience',401,'ERR_JWT_CLAIM_VALIDATION_FAILED']]),'negative probes');
    rows.push(row);
  }
  return rows;
}

async function identity(inputs) {
  const {cases}=await compatibility({scenario:'identity'});
  return inputs.map(input=>{
    const c=cases.find(item=>item.scenario===input.id);
    // Rotation publishes both IDs. The retained old ID alone says nothing about the new signer.
    const originalPresent=c.sameId || c.scenario==='rotation';
    const material=originalPresent && (!c.sameId || c.sameMaterial);
    const decisions=c.rows.flatMap(x=>[x.cached,x.fresh,x.refreshed]);
    const denials=decisions.filter(x=>x!=='accepted').length;
    const row=observation(input,{names:verdict(originalPresent),material:verdict(material),
      prepublished:verdict(c.sameId && c.sameMaterial),replay:c.verdict},0,denials);
    check(row,cases.length===3 && decisions.length===9 && denials===input.denials &&
      decisions.every(code=>['accepted','ERR_JWS_SIGNATURE_VERIFICATION_FAILED','ERR_JWKS_NO_MATCHING_KEY'].includes(code)),
      'snapshot decisions');
    return row;
  });
}

export const methods={retirement:retire,matrix:transport,boundary:transport,identity,
  timing:(inputs,trace)=>timing(inputs,trace),q8:inputs=>timing(inputs)};
