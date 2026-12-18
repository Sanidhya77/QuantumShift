export function report(r) {
  const tested = r.checks.filter(c=>c.phase==='Candidate');
  const direct = r.checks.filter(c=>c.phase==='Direct switch' && !c.pass);
  const verdict = r.ready ? 'Ready for review' : 'Blocked';
  const address = r.current.maxHeaderBytes.toLocaleString('en-US');
  const rows = r.checks.map(c => '| '+ c.phase + ' | ' + c.name + ' | ' + c.expected + ' | ' +
    c.actual + ' | ' + (c.pass ? 'Pass' : '**Fail**') + ' |');
  const headerFailed = tested.some(c=>c.name==='New HTTP request' && c.actual===431);
  const explanation = headerFailed
    ? 'The HTTP listener returned 431. The new request exceeds this route’s header budget. Review the claim set and each gateway limit with the service owner, then test again. No algorithm substitution or limit increase was applied.'
    : r.ready ? 'The staged policy preserves the test sessions during a planned rollback. Review the overlap period and retirement conditions before approving a copy.'
    : 'At least one required check failed. Review the failed rows before proposing another change.';
  return [
    '# QuantumShift / Campus API',
    '',
    '**' + verdict + '** · RS256 → ' + r.target + ' · Local demo · ' + r.digest,
    '',
    explanation,
    '',
    '| Direct switch failures | Staged checks passed | RSA token | New token | HTTP header limit |',
    '|---:|---:|---:|---:|---:|',
    '| '+direct.length+' | '+tested.filter(c=>c.pass).length+' / '+tested.length+' | '+r.bytes.rsa+
      ' B | '+r.bytes.target+' B | '+address+' B |',
    '',
    '## Findings and proposed code change',
    '',
    'The direct switch compares an unchanged verifier, a stale key snapshot and a full rollback with the planned session policy. Each row below points to the original source.',
    '',
    '| Source | Current setting | Recommendation |',
    '|---|---|---|',
    ...r.findings.map(f=>'| '+f.file+':'+f.line+' | '+f.key+' = '+JSON.stringify(f.value)+' | '+f.detail+' |'),
    '',
    '### Proposed overlap policy',
    '',
    'This diff shows the state after preparation. Applying it in one step would skip the key refresh check.',
    '',
    '```diff',r.patch.trimEnd(),'```',
    '',
    '## Deployment order for this sample',
    '',
    '1. **Prepare.** Check that every reader can parse the mixed key set. Enable both approved algorithms, publish both public keys and refresh each verifier. Keep issuing RSA.',
    '2. **Switch.** Issue '+r.target+' only after every route accepts a synthetic target token. Keep verifying valid RSA sessions during the approved overlap.',
    '3. **If reverting.** Restore RSA issuance only if policy permits. In this run the last target token has '+r.remaining+' seconds left. Retain permitted verification until those sessions expire or require reauthentication.',
    '4. **If continuing.** Retire RSA after the last allowed RSA token expires, accounting for clock tolerance and any additional issuers. Confirm every verifier has updated.',
    '',
    '## Measured evidence',
    '',
    '| Phase | Test | Expected | Observed | Result |',
    '|---|---|---|---|---|', ...rows,
    '',
    'HTTP 204 means the listener received the header. Signature and claim checks run separately. A denial passes only if it matches the expected reason. Direct switch failures are comparison cases. Baseline and candidate failures block staging.',
    '',
    '## Boundary',
    '',
    'This audit covers one demo policy. The signatures, JOSE verification and loopback HTTP requests are real. Time, cached key snapshots, rollout order and users are controlled fixtures. The test assumes planned rotation, zero clock tolerance and no key compromise. It does not measure real cache refresh timing, external gateways or revocation.',
    '',
    r.ready ? 'After explicit review, create a separate local copy with `node cli.mjs stage '+r.target+' --approve '+r.digest+'`. This does not deploy anything.' : 'Staging is disabled for this result.',
    ''
  ].join('\n');
}
