// Plain words for a result. The page, the command line and the saved report all use this text.
const said = check => check.problem==='timeout' ? 'no answer in time' : check.problem==='offline' ? 'no app at the address' : check.problem || check.status===null ? 'a dropped connection' : 'HTTP '+check.status;

export function setupHelp({code,status}) {
  const answered = 'HTTP '+status;
  return {
    OFFLINE:{title:'No app answered at this address', text:'Start your test copy, then check the port in the address.'},
    OPEN:{title:'This page answers without a login', text:'It gave '+answered+' to a request with no login. Choose a page that only works after sign-in.'},
    NOT_FOUND:{title:'The app has no page at this address', text:'It answered '+answered+'. Check the path, and choose a page that opens with a plain GET request.'},
    ANSWER:{title:'The app is not answering normally', text:'It answered '+(status ? answered : 'with a dropped connection')+' before any login was sent. Check its own log first.'},
    KEYS_NOT_READ:{title:'The app never read the test keys', text:'Set the key address in your test copy to the one shown here, then restart it. If it runs in a container, this computer has a different address from inside it.'},
    LOGIN_REFUSED:{title:'The app read the keys but refused a normal test login', text:'It answered '+(status ? answered : 'with a dropped connection')+'. Check the issuer and audience settings. If the app needs a role or an email in the login, add it under More settings.'}
  }[code];
}

const fixes = {
  fake:{headline:'This app accepts fake logins', summary:'It let in a login signed by a stranger. This matters today, not only for the switch.',
    warning:'Fix this before you plan any switch. It is a problem today.',
    cause:'the app reads the login but does not check its signature.',
    steps:[['Turn on signature checks','Verify every login with the published keys before you use it.'],['Restart the test copy','It must run the new code.'],['Run the same six checks','The fake login should now be refused.']]},
  before:{headline:'The app did not accept a normal login', summary:'The setup login worked, but the same kind of login then failed. The other results depend on this one.',
    warning:'Do not use this result yet. The app must accept a normal login first.',
    cause:'the app is limiting requests, restarting or depends on something that is not steady.',
    steps:[['Read the app’s own log','Look at the time of this request.'],['Restart the test copy','Keep only one copy running.'],['Run the same six checks','The first login should answer 200.']]},
  after:{headline:'Adding the new key stops everyone logging in', summary:'The app accepted a normal login. It refused the same kind of login as soon as a quantum-safe key joined the key list.',
    warning:'Do not add a quantum-safe key to your live key list until this app passes.',
    cause:'the app’s login library rejects the whole key list when it finds a key type it does not know. The key list standard says it should skip such keys.',
    steps:[['Update the login library','Or use one that skips keys it does not know.'],['Restart the test copy','It must read the key list again.'],['Run the same six checks','The second login should now answer 200.']]},
  afterError:{headline:'Adding the new key makes the app fail', summary:'The app accepted a normal login. With a quantum-safe key in the list, the same kind of login answers with an error.',
    warning:'Do not add a quantum-safe key to your live key list until this app passes.',
    cause:'the app or its login library stops with an error when it finds a key type it does not know.',
    steps:[['Read the app’s own log','Find the error at the time of this request.'],['Update the login library','Or use one that skips keys it does not know.'],['Run the same six checks','The second login should now answer 200.']]},
  expired:{headline:'This app accepts expired logins', summary:'It let in a login that ended ten minutes ago. This matters today, not only for the switch.',
    warning:'Fix this before you plan any switch. It is a problem today.',
    cause:'the app does not check the expiry time, or allows more than ten minutes of clock difference.',
    steps:[['Turn on the expiry check','Allow a minute or two of clock difference at most.'],['Restart the test copy','It must run the new code.'],['Run the same six checks','The expired login should now be refused.']]},
  larger:{headline:'Quantum-safe logins are too big for this app', summary:'A normal login works. The same login fails when it grows to the size of a quantum-safe one.',
    warning:'The new key in the list did not disturb this app, but do not sign logins with it until this app passes.',
    cause:'the app’s server or a proxy in front of it has a limit on header size.',
    steps:[['Raise the header limit','Or keep the login on the server and send a short session ID.'],['Restart the test copy','Restart the proxy too, if there is one.'],['Run the same six checks','The larger login should get the same answer as a normal one.']]},
  quantum:{headline:'This app cannot accept quantum-safe logins yet', summary:'Adding the new key did not break RSA logins. The app is not ready to switch to the new key.',
    warning:'The new key in the list did not disturb this app, but do not sign logins with it until this app passes.',
    cause:'ML-DSA-44 is not in the app’s list of allowed algorithms, or its login library does not support it.',
    steps:[['Allow ML-DSA-44 beside RS256','Update the login library first if it does not know the name.'],['Restart the test copy','It must run the new settings.'],['Run the same six checks','The quantum-safe login should now answer 200.']]},
  tooEarly:{headline:'This app already accepts quantum-safe logins', summary:'You said it should not accept them yet, and it did.',
    warning:'Decide this before you add a quantum-safe key to your live key list.',
    cause:'the app accepts any algorithm its login library knows, or ML-DSA-44 is already allowed.',
    steps:[['Decide what you want','If this is fine, choose “Yes, accept both” and run again.'],['Or list the allowed algorithms','Allow only RS256 until you are ready to switch.'],['Run the same six checks','The quantum-safe login should match your choice.']]}
};

const goodText = {
  before:['The test setup works','With one key in the list, the app reads it and lets the login in. This is how things are today.'],
  after:['The new key does not disturb RSA logins','The app uses the new key list and still accepts the RSA login.'],
  larger:['The bigger request gets through','A quantum-safe signature is 2,420 bytes, against 256 for RSA. This login was padded to that size and got the same answer as a normal one.'],
  expired:['Expired logins are refused','The app refused a login that ended ten minutes ago, while a good login still worked.'],
  fake:['Fake logins are refused','The app refused a login signed by a stranger, while a good login still worked.']
};

function one(check, {mode}) {
  const {id,result} = check, answer = said(check);
  if (check.reason==='NOT_USED') return ['Not tested','The app fetched the new list but still used the old one, so an answer here could be misleading.','restart your test copy when the run asks for it, then run again.'];
  if (check.reason) return ['Not tested','The app never fetched the new list, so an answer here could be misleading.','restart your test copy when the run asks for it, then run again.'];
  if (result==='pass') {
    if (id==='quantum') return mode==='both' ? ['It reads the new kind of login','The app accepted a login signed with the quantum-safe key.','nothing to do here.'] : ['It refuses the new kind of login, as you asked','RSA logins still work, so this refusal comes from the app’s own rules.','nothing to do here until you are ready to switch.'];
    if (id==='larger' && check.meaning==='refused') return ['The bigger request gets through','This login was padded to the size of a quantum-safe one. The server did not call it too large.','nothing to do here. The refusal comes from the key list, not the size.'];
    return [...goodText[id], id==='before' ? 'compare it with the next login, which is the same kind.' : 'nothing to do here.'];
  }
  if (result==='unproven') return id==='quantum' ? ['Refused, but for the wrong reason','You said this app should not accept quantum-safe logins yet. It refused this one, but it now refuses good logins too.','fix the second login, then run this one again.']
    : ['Refused, but this proves nothing yet', (id==='expired' ? 'An expired login' : 'A login signed by a stranger')+' should be refused. The app now refuses good logins too, so this result does not show that it checks the '+(id==='expired' ? 'time.' : 'signature.'),'fix the second login, then run this one again.'];
  // Failures from here on.
  if (check.meaning==='unexpected') return ['The app did not give a clear answer','The answer was '+answer+'. That is neither accepted nor refused, so it cannot pass.','look at the app’s own log for the time of this request.'];
  if (id==='before') return ['A normal login was refused','The answer was '+answer+'.','fix this one first. The other results depend on it.'];
  if (id==='after') return ['The same kind of login is now refused','The only difference is the new key list. The answer was '+answer+'.','fix this one first. It would lock out people who are already signed in.'];
  if (id==='larger') return ['The bigger request was refused for its size','The answer was '+answer+'. A normal login got through.','raise the header limit in the server or proxy, then run again.'];
  if (id==='quantum') return check.meaning==='accepted' ? ['It accepted the new kind of login too early','You said this app should not accept quantum-safe logins yet.','change your choice, or allow only RS256 in the app.']
    : check.meaning==='large' ? ['The new kind of login is too large for the server','The answer was '+answer+'.','raise the header limit first, then run again.']
    : ['It does not accept the new kind of login','The answer was '+answer+'.','fix the RSA login first if it failed too. Otherwise allow ML-DSA-44 in the app.'];
  return id==='expired' ? ['It accepted an expired login','This login ended ten minutes ago. The answer was '+answer+'.','turn on the expiry check. This matters today.']
    : ['It accepted a fake login','A stranger signed this login. The answer was '+answer+'.','turn on signature checks before anything else.'];
}

export function explain(result) {
  const {checks,mode,verdict} = result;
  const failed = id => checks.find(check=>check.id===id && check.result==='fail');
  const details = checks.map(check=>{ const [title,text,next] = one(check,result); return {id:check.id,title,text,next}; });
  if (verdict==='NOT_READY') {
    // The quantum-safe login can fail only because of its size, so size comes first.
    const focus = ['fake','before','after','expired','larger','quantum'].find(failed);
    const check = failed(focus);
    const key = focus==='after' && check.meaning!=='refused' ? 'afterError' : focus==='quantum' && mode==='rsa' && check.meaning==='accepted' ? 'tooEarly' : focus;
    return {focus, ...fixes[key], checks:details};
  }
  const plain = (headline,summary,warning) => ({focus:null, headline, summary, warning, cause:null, steps:[], checks:details});
  const others = 'This covers one page of one test copy. Check every app that reads your keys before you ';
  if (verdict==='READY') return mode==='both' ? plain('This app is ready for the new key','It accepted RSA and quantum-safe logins, and refused the expired and fake ones.',others+'switch.')
    : plain('Adding the new key does not break this app','RSA logins still work with both keys in the list. The app refuses quantum-safe logins, as you asked.',others+'add the new key.');
  if (checks.some(check=>check.reason==='NOT_USED')) return plain('The app fetched the new key list but does not use it',
    'It may have failed to read the list and kept the old one. If so, nobody can log in after the next restart. Run again, and restart your test copy when the run asks for it.','Do not read this as a pass. Five of the six logins were not tested.');
  return plain('The app has not read the new key list','RSA logins may seem to work only because the app still remembers the old list. Restart your test copy when the run asks for it.','Do not read this as a pass. Five of the six logins were not tested.');
}
