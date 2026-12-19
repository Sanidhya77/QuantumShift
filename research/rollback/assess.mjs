// Classify a replication, never an approval. Timing misses are inconclusive.
const missingKey='ERR_JWKS_NO_MATCHING_KEY';
const probes=[
  // name, resolver, planned start (ms), lookup delta, installed keys, cooldown before
  ['prime','prime',-1000,1,'AB',false],
  ['warm-immediate','immediate',58000,1,'AB',false],
  ['warm-delayed','delayed',58000,1,'AB',false],
  ['warm-independent','independent',58000,1,'AB',false],
  ['fresh-C','fresh',90000,1,'ABC',false],
  ['immediate-C','immediate',90000,1,'ABC',false],
  ['delayed-C','delayed',90000,0,'AB',true],
  ['prior-A','delayed',90000,0,'AB',true],
  ['active-B','delayed',90000,0,'AB',true],
  ['independent-C','independent',93000,1,'ABC',false],
  ['same-C-retry','delayed',94000,1,'ABC',false]
];

export function assess(trace){
  const {rows,reads,wallDriftMs}=trace;
  const issues=[],differences=[];
  if(trace.clock!=='elapsed' || !Number.isFinite(wallDriftMs) || Math.abs(wallDriftMs)>50)
    issues.push('Clock reference or drift');
  if(!Array.isArray(rows) || rows.length!==probes.length || !Array.isArray(reads) ||
    reads.some(f=>!f || typeof f.client!=='string') ||
    rows.some((r,i)=>r?.name!==probes[i][0] || r.client!==probes[i][1]))
    return {status:'INCONCLUSIVE',issues:['Incomplete or unordered observations'],differences};
  const expiry=reads.find(x=>x.client==='prime')?.filledMs+60000;
  const installed=new Map();
  let counted=0;
  for(const [i,[name,client,target,lookups,ids,cooling]] of probes.entries()){
    const r=rows[i];
    if(![r.atMs,r.completedMs,r.installedMs,r.lookups].every(Number.isSafeInteger) ||
       typeof r.coolingBefore!=='boolean' || !r.outcome || !r.ids ||
       Math.abs(r.atMs-target)>500 || r.completedMs<r.atMs ||
       ['ERR_JWKS_TIMEOUT','verification error'].includes(r.outcome))
      issues.push(name+' timing or execution');
    const fetches=reads.filter(x=>x.client===client && x.selectedMs>=r.atMs && x.selectedMs<=r.completedMs);
    counted+=fetches.length;
    if(fetches.length!==r.lookups) issues.push(name+' lookup accounting');
    for(const f of fetches){
      if(![f.selectedMs,f.filledMs,f.releasedMs].every(Number.isSafeInteger) ||
         f.filledMs>f.selectedMs || f.selectedMs-f.filledMs>=60000 ||
         f.releasedMs<f.selectedMs || f.releasedMs>r.completedMs ||
         r.installedMs<f.releasedMs-50 || r.installedMs>r.completedMs+50)
        issues.push(name+' delivery boundaries');
      if(name==='prime' && (f.selectedMs>=0 || f.filledMs!==f.selectedMs)) issues.push('Late prime');
      if(name.startsWith('warm-')){
        const delayed=client!=='immediate';
        if(f.filledMs!==expiry-60000 || f.ids!=='AB' || f.selectedMs>=expiry ||
           (delayed ? f.releasedMs<=expiry || Math.abs(f.releasedMs-f.selectedMs-3000)>500 ||
             r.installedMs<=expiry : r.installedMs>=expiry))
          issues.push(name+' did not reproduce the required delivery window');
      }
      if(f.ids!==r.ids) issues.push(name+' snapshot disagreement');
    }
    if(!fetches.length && installed.get(client)!==r.installedMs) issues.push(name+' unexplained installation');
    installed.set(client,r.installedMs);
    const expected=name==='delayed-C'?missingKey:'accepted';
    if(r.outcome!==expected || r.ids!==ids || r.lookups!==lookups || r.coolingBefore!==cooling)
      differences.push(name);
  }
  if(!Number.isFinite(expiry) || counted!==reads.length) issues.push('Incomplete request trace');
  return {status:issues.length?'INCONCLUSIVE':differences.length?'DIFFERENT':'REPRODUCED',issues,differences};
}
