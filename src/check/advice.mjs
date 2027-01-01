// Plain words for a result. The page, the command line and the saved report all use this text.
import { attacks } from './attacks.mjs';
import { unknownKinds } from './unknown.mjs';
import { cookieLimit, inLogin, inWords, isRsa, newSigners, signers, usualLength, usualNew } from './decide.mjs';

// Stands for ML-DSA-44 where the text means that one and not the new key of this run.
const smaller = '{smaller}';
const number = value => value.toLocaleString('en');
const said = check => check.mixed ? 'different each time' : check.problem==='timeout' ? 'no answer in time' : check.problem==='offline' ? 'no app at the address' : check.problem || check.status===null ? 'a dropped connection' : 'HTTP '+check.status;

export function setupHelp({code,status}) {
  const answered = 'HTTP '+status;
  return {
    OFFLINE:{title:'No app answered at this address', text:'Start your test copy, then check the port in the address.'},
    OPEN:{title:'This page answers without a login', text:'It gave '+answered+' to a request with no login. Choose a page that only works after sign-in.'},
    NOT_FOUND:{title:'The app has no page at this address', text:'It answered '+answered+'. Check the path, and choose a page that opens with a plain GET request.'},
    ANSWER:{title:'The app is not answering normally', text:'It answered '+(status ? answered : 'with a dropped connection')+' before any login was sent. Check its own log first.'},
    KEYS_NOT_READ:{title:'The app never read the test keys', text:'Set the key address in your test copy to the one shown here, then restart it. If it runs in a container, say so in the check, because this computer has a different address from inside it. Some apps never ask for the keys if the login is signed in another way than they allow.'},
    MIXED:{title:'Your app gives different answers to the same login', text:'Some of its processes accepted a normal login and others refused it. Restart the whole test copy, so that every process reads the test keys.'},
    LOGIN_REFUSED:{title:'The app read the keys but refused a normal test login', text:'It answered '+(status ? answered : 'with a dropped connection')+'. Check the issuer and audience settings, and where your app looks for the login. If it needs a role, an email or a user that exists, add it to the test login.'}
  }[code];
}

const fixes = {
  unclear:{headline:'This app fails on a login that it should refuse', summary:'It did not let the login in, but it answered with an error or not at all. That is no clear refusal.',
    warning:'Do not read this as a pass. Find the error first.',
    cause:'the app does not catch the error from its login library.',
    steps:[['Read the app’s own log','Find the error at the time of this request.'],['Answer 401 instead','A login that is wrong or too old should be refused, not crash the page.'],['Run the same six checks','The expired and fake logins should get 401.']]},
  mixed:{headline:'Some copies of this app refuse a login that others accept', summary:'The same login got different answers. People would be locked out at random, depending on the process they reach.',
    warning:'Do not add a quantum-safe key to your live key list until every process gives the same answer.',
    cause:'the app’s processes hold different key lists, or they do not all run the same version.',
    steps:[['Restart the whole test copy','Every process must run the same code and read the list again.'],['Read the log of each process','Look for one that could not read the key list.'],['Run the same six checks','Each login should get one answer.']]},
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
  afterOrder:{headline:'This app breaks when the new key comes first', summary:'With a quantum-safe key first in the key list, a normal login failed. With the same key last, the login worked.',
    warning:'Do not add a quantum-safe key to your live key list until it is certain to stay last, or until this app passes.',
    cause:'the app’s login library stops at the first key it does not know, before it reaches the right one.',
    steps:[['Put the new key last','This is the quick fix if you control the key list. A login service may choose the order itself.'],['Update the login library','Or use one that skips keys it does not know. Then the order no longer matters.'],['Run the same six checks','The second login should answer 200 with the new key first.']]},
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

// How many characters before the signature still fit in the cookie.
const fits = ({newAlg=usualNew,carry}) => cookieLimit-carry.cookie.length-1-inLogin(newSigners[newAlg]);
// What the test assumed about the length of a login, so that a person can correct it.
const assumed = result => result.loginLength===undefined || result.loginLength===usualLength ? 'The test login is as long as one from a real login server, '+number(usualLength)+' characters before its last dot.'
  : result.loginLength ? 'You set the length of a login to '+number(result.loginLength)+' characters before its last dot.' : 'The test login was not padded, so real logins are probably longer.';
function cookieText(result) {
  const {alg='RS256',newAlg=usualNew,loginLength=usualLength} = result;
  const size = inLogin(newSigners[newAlg]), never = size>cookieLimit, guessed = !never && loginLength===usualLength;
  return {headline:'Quantum-safe logins are too big for a cookie', summary:'Browsers drop a cookie of more than 4,096 bytes. People would sign in and still be signed out.'+(never ? '' : ' '+assumed(result)),
    warning:'The new key in the list may be fine, but do not sign logins with it until they fit.',
    cause:never ? 'an ML-DSA-44 signature alone takes '+number(size)+' characters, so no login signed with it fits in one cookie.'
      : 'a quantum-safe signature adds about '+number(Math.round((size-inLogin(signers[alg]))/100)*100)+' characters, and the details in the login take the rest of the space.',
    steps:guessed ? [['Measure one of your real logins','Count the characters before its last dot. Up to about '+number(fits(result))+' fit. If yours is shorter, set the login length and run again.'],
      ['Or keep the login on the server','Put a short session ID in the cookie. Moving roles and profile details out of the login can help too.'],['Run the same six checks','The larger login should then fit.']]
      : [never ? ['Keep the login on the server','Put a short session ID in the cookie.'] : ['Make the login smaller','Move roles and profile details out of it.'],
      never ? ['Or use '+smaller,'Its signature takes '+number(inLogin(newSigners[usualNew]))+' characters, so a small login fits.'] : ['Or keep the login on the server','Put a short session ID in the cookie.'],
      ['Run the same six checks','The larger login should then fit.']]};
}
const unknownReason = reason => reason==='NO_GOOD_LOGIN' ? 'The app stopped accepting good logins before the made-up keys were added.' : untested[reason];

const problems = {ACCEPTED:'It let this login in.', FETCHED:'It did not let the login in, but it opened the address that the login named.',
  UNCLEAR:'It did not let the login in, but it answered with an error or not at all.', NO_GOOD_LOGIN:'The app stopped accepting good logins too, so this proves nothing.'};
// The forged logins in plain words, for the command line and the report.
export const explainAttacks = ({checks}) => checks.map(({id,result,reason,attempts})=>{
  const {name,rule,link,harm,fix} = attacks.find(attack=>attack.id===id), through = attempts.filter(({accepted})=>accepted).map(({how})=>how);
  return {id, name, rule, link, result, text:result==='pass' ? 'Refused.' : problems[reason]+(result==='fail' ? ' '+harm : ''), through, fix:result==='fail' ? fix : null};
});
function attackText({attacks:forged}) {
  const list = explainAttacks(forged), bad = list.filter(({result})=>result==='fail');
  return {headline:'This app falls for '+bad.length+' of '+attacks.length+' login attacks', summary:'The six switch checks found no failure, but a forged login got further than it should. This matters today, not only for the switch.',
    warning:'Fix this before you plan any switch. It is a problem today.', cause:'the app leaves out a check that its login library needs you to turn on.',
    steps:[...bad.map(({name,fix})=>[name,fix]),['Run the same checks again','Every forged login should be refused.']]};
}

// The made-up keys in plain words.
const untested = {NO_RECOVERY:'The app did not accept good logins again with a normal list, so this proves nothing.', RECOVERED:'The app refused logins for a moment and then recovered, without using the new list for certain.',
  SOME_OLD:'Some copies of the app still used the old list.', NOT_USED:'The app fetched this list but still used the old one. Restart your test copy when the run asks for it.', OLD_LIST:'The app never fetched this list. Restart your test copy when the run asks for it.'};
export const explainUnknown = result => JSON.parse(inWords(JSON.stringify((result.unknown?.checks ?? []).map(({id,result:outcome,reason,status})=>{
  const {name,detail} = unknownKinds.find(kind=>kind.id===id), what = 'We added '+detail+'. ';
  return {id, name, result:outcome, text:what+(outcome==='pass' ? 'The app skipped it and normal logins still work.' : outcome==='fail' ? (reason==='MIXED' ? 'Some copies of the app then refused a normal RSA login.' : 'The app then refused a normal RSA login, with '+(status===null ? 'no answer' : 'HTTP '+status)+'.') : untested[reason])};
})),result.alg));
function unknownText({unknown}) {
  const bad = unknown.checks.filter(({result})=>result==='fail').map(({id})=>unknownKinds.find(kind=>kind.id===id).name.toLowerCase());
  return {headline:'This app breaks when it meets a key it does not know', summary:'It passed the six switch checks. But '+(bad.length ? bad.join(' and ').replace(/ and (?=.* and )/g,', ') : 'several made-up keys together')+' in the key list stopped normal logins. Everyone would be locked out again when the next new kind of key arrives.',
    warning:'Today’s switch can work. Fix this before anyone adds another kind of key to the list.',
    cause:'the app’s login library knows today’s keys but rejects the whole list when it finds one that it does not know. The key list standard says it should skip such keys.',
    steps:[['Update the login library','Or use one that skips keys it does not know.'],['Or fix your own reader','If your code reads the list, skip a key with an unknown type, algorithm or curve, and carry on with the rest.'],['Run the same checks again','The made-up keys should no longer change anything.']]};
}

const goodText = {
  before:['The test setup works','With one key in the list, the app reads it and lets the login in. This is how things are today.'],
  after:['The new key does not disturb RSA logins','The app uses the new key list and still accepts the RSA login.'],
  expired:['Expired logins are refused','The app refused a login that ended ten minutes ago, while a good login still worked.'],
  fake:['Fake logins are refused','The app refused a login signed by a stranger, while a good login still worked.']
};

function one(check, result) {
  const {mode, alg='RS256', newAlg=usualNew, carry={}} = result;
  if (check.reason==='RECOVERED') return ['Key change unconfirmed','The original login recovered, but the spare key never worked consistently.','restart the app and check again.'];
  const {id,result:outcome} = check, answer = said(check);
  if (check.reason==='NOT_USED') return ['Not tested','The app fetched the new list but still used the old one, so an answer here could be misleading.','restart your test copy when the run asks for it, then run again.'];
  if (check.reason==='SOME_OLD') return ['Not tested','Some copies of the app used the new list and others still used the old one, so one answer could be misleading.','restart every process of your test copy, then run again.'];
  if (check.reason) return ['Not tested','The app never fetched the new list, so an answer here could be misleading.','restart your test copy when the run asks for it, then run again.'];
  if (outcome==='pass') {
    if (id==='quantum') return mode==='both' ? ['It reads the new kind of login','The app accepted a login signed with the quantum-safe key.','nothing to do here.'] : ['It refuses the new kind of login, as you asked','RSA logins still work, so this refusal comes from the app’s own rules.','nothing to do here until you are ready to switch.'];
    if (id==='larger' && check.meaning==='refused') return ['The bigger request gets through','This login was padded to the size of a quantum-safe one. The server did not call it too large.','nothing to do here. The refusal comes from the key list, not the size.'];
    if (id==='larger') return ['The bigger request gets through','A quantum-safe signature is '+number(newSigners[newAlg])+' bytes, against '+signers[alg]+' for RSA. This login was padded to that size and got the same answer as a normal one.'+
      (carry.cookie ? ' With its name, the cookie takes '+number(carry.cookie.length+check.size)+' of the '+number(cookieLimit)+' bytes that browsers keep. '+assumed(result) : ''),'nothing to do here.'];
    return [...goodText[id], id==='before' ? 'compare it with the next login, which is the same kind.' : 'nothing to do here.'];
  }
  if (outcome==='unproven') return id==='quantum' ? ['Refused, but for the wrong reason','You said this app should not accept quantum-safe logins yet. It refused this one, but it now refuses good logins too.','fix the second login, then run this one again.']
    : ['Refused, but this proves nothing yet', (id==='expired' ? 'An expired login' : 'A login signed by a stranger')+' should be refused. The app now refuses good logins too, so this result does not show that it checks the '+(id==='expired' ? 'time.' : 'signature.'),'fix the second login, then run this one again.'];
  // Failures from here on.
  if (check.mixed) return ['The answers were not the same each time','The same login was accepted by some copies of the app and not by others.','restart every process of your test copy, then run again.'];
  if (check.dropped) return ['Too big for a cookie','With its name, this cookie takes '+number(carry.cookie.length+check.size)+' bytes. Browsers drop it above '+number(cookieLimit)+', whatever the app answers.'+(inLogin(newSigners[newAlg])>cookieLimit ? '' : ' '+assumed(result)),inLogin(newSigners[newAlg])>cookieLimit ? 'keep the login on the server, or use '+smaller+'.' : 'make the login smaller, or keep it on the server.'];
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

// "RSA" in these texts means the kind of login the app uses today.
export function explain(result) {
  const {alg='RS256',newAlg=usualNew} = result;
  // The texts name ML-DSA-44. “smaller” marks the places where it is meant as the smaller choice.
  const text = JSON.stringify(explainRsa(result)).replaceAll('ML-DSA-44',newAlg).replaceAll(smaller,'ML-DSA-44');
  return JSON.parse(isRsa(alg) ? text : inWords(text,alg));
}
function explainRsa(result) {
  const {checks,mode,verdict} = result;
  const failed = id => checks.find(check=>check.id===id && check.result==='fail');
  const details = checks.map(check=>{ const [title,text,next] = one(check,result); return {id:check.id,title,text,next}; });
  if (verdict==='NOT_READY' && !checks.some(({result})=>result==='fail')) return {focus:null, ...(result.attacks?.verdict==='LETS_IN' ? attackText : unknownText)(result), checks:details};
  if (verdict==='NOT_READY') {
    // The quantum-safe login can fail only because of its size, so size comes first.
    // An error on a bad login is no proof that the app lets it in.
    const letIn = id => { const check = failed(id); return check && (check.meaning==='accepted' || check.mixed?.accepted); };
    const focus = letIn('fake') ? 'fake' : ['before','after'].find(failed) ?? (letIn('expired') ? 'expired' : ['larger','quantum','expired','fake'].find(failed));
    const check = failed(focus), bad = focus==='fake' || focus==='expired';
    const key = bad ? (letIn(focus) ? focus : 'unclear') : check.mixed?.accepted ? 'mixed' : focus==='larger' && check.dropped ? 'cookie' : focus==='after' && check.meaning!=='refused' ? 'afterError' : focus==='quantum' && mode==='rsa' && check.meaning==='accepted' ? 'tooEarly' : focus;
    if (key==='cookie') return {focus, ...cookieText(result), checks:details};
    if (!['after','afterError'].includes(key)) return {focus, ...fixes[key], checks:details};
    if (result.newKeyLast==='works') return {focus, ...fixes.afterOrder, checks:details};
    const order = result.newKeyLast==='fails' ? ' It made no difference if the new key was first or last in the list.'
      : ' We could not test the other key order, because the app did not use the list again in time.';
    return {focus, ...fixes[key], summary:fixes[key].summary+order, checks:details};
  }
  const plain = (headline,summary,warning) => ({focus:null, headline, summary, warning, cause:null, steps:[], checks:details});
  const others = 'This covers one page of one test copy with the new key first. Check every app that reads your keys before you ';
  const skipped = result.unknown ? ' It also skipped three made-up kinds of key.' : '';
  if (verdict==='READY') return mode==='both' ? plain('This app is ready for the new key','It accepted RSA and quantum-safe logins, and refused the expired and fake ones.'+skipped,others+'switch.')
    : plain('Adding the new key does not break this app','RSA logins still work with both keys in the list. The app refuses quantum-safe logins, as you asked.'+skipped,others+'add the new key.');
  if (checks.some(check=>check.reason==='RECOVERED')) return plain('The key change is unconfirmed','The original login recovered after a failure. Restart the test copy and check again.','The app may still be using its old list.');
  if (checks.some(check=>check.reason==='SOME_OLD')) return plain('Some copies of the app still use the old key list','The app runs several processes and each remembers its own list. Run again, and restart every process when the run asks for it.','Do not read this as a pass. Five of the six logins were not tested.');
  if (checks.some(check=>check.reason==='NOT_USED')) return plain('The app fetched the new key list but does not use it',
    'It may have failed to read the list and kept the old one. If so, nobody can log in after the next restart. Run again, and restart your test copy when the run asks for it.','Do not read this as a pass. Five of the six logins were not tested.');
  if (result.attacks && result.attacks.verdict!=='HELD' && checks.every(({result})=>result==='pass')) return plain('The login attacks gave no clear answer',
    result.attacks.reason ? 'The app stopped accepting good logins during the attacks, so its refusals prove nothing. It may limit wrong logins. Turn that off in the test copy and run again.' : 'No forged login got in, but the app answered at least one with an error and not with a refusal. Look at its own log.','Do not read this as a pass. The six switch checks did pass.');
  if (result.unknown && checks.every(({result})=>result==='pass')) return plain('The made-up keys gave no clear answer',
    unknownReason(result.unknown.reason),'Do not read this as a pass. The six switch checks did pass.');
  return plain('The app has not read the new key list','RSA logins may seem to work only because the app still remembers the old list. Restart your test copy when the run asks for it.','Do not read this as a pass. Five of the six logins were not tested.');
}
