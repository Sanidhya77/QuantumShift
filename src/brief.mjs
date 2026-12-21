// A compact, local handoff for maintainers and read-only agent explanations.
export function migrationBrief(original,advice) {
  const {candidate,evidence}=advice;
  const retirement=original.scenario==='retirement';
  const field=retirement?'retireAt':'rollbackAt';
  function summary(label,r) {
    return label+' · '+r.verdict+' · '+r.id+' · '+field+' '+r.change[field]+' s · '+
      r.failures+' mismatches · '+r.grants+' unexpected grants · '+r.denials+' unexpected denials · '+
      (r.policy?r.policy.passed+'/'+r.policy.required+' policy controls passed':'controls unmeasured');
  }
  function event(label,row) {
    if(!row) return '';
    return [label+' · row '+row.row, row.firstRead!=null && 'first fetch '+row.firstRead+' s',
      row.delivery!=null && 'delivery '+row.delivery+' s',row.issuedAt!=null && 'issued '+row.issuedAt+' s',
      row.installedAt!=null && 'installed '+row.installedAt+' s',row.ids && 'keys '+row.ids,
      'at '+row.at+' s',row.lookups!=null && row.lookups+' lookups',
      row.status && 'HTTP '+row.status,row.actual].filter(Boolean).join(' · ');
  }
  const assumption=retirement?
    'Immediate policy changes, zero clock tolerance, '+original.rules.direction+' '+original.rules.mode+' retirement.':
    'Controlled whole seconds and simulated initial delivery across '+original.histories+' warmed histories.';
  return [
    '# QuantumShift · '+(retirement?'Key retirement':'Rollback')+' review',
    summary('Submitted',original),event('First mismatch',evidence.first),
    event('Fresh consumer',evidence.fresh),event('Limiting consumer',evidence.limiting),
    advice.reason,
    evidence.earliest!=null && 'Modeled bound '+evidence.earliest+' s · owner deadline '+evidence.deadline+' s',
    candidate && '~~~diff\n'+advice.diff+'\n~~~',
    candidate && summary('Retested',candidate),event('Same history on retest',evidence.retested),
    advice.attempt && 'Withheld retest · '+advice.attempt.verdict+' · '+advice.attempt.id,
    'Reference adapter · Node '+original.node+' · synthetic sessions and real signatures. '+assumption,
    'Row numbers start at 1 in each review. Compare the exported offline package with `node replay.mjs --compare`.',
    'Preview only. No policy or deployment changed. A review ID does not confer approval.'
  ].filter(Boolean).join('\n\n')+'\n';
}
