// node cli.mjs check-app
import { parseArgs } from 'node:util';
import { carrier, parseTarget } from './target.mjs';
import { checkApp } from './run.mjs';
import { attacks } from './attacks.mjs';
import { unknownKinds } from './unknown.mjs';
import { explain, explainAttacks, explainUnknown, setupHelp } from './advice.mjs';
import { isLength, loginName, longestLength, newSigners, reportPath, signers, usualLength, usualNew } from './decide.mjs';
import { environment, manage } from './start.mjs';
import { program } from '../program.mjs';

export const usage = `Usage: ${program} check-app --url http://localhost:3000/api/me [options]

${program==='node cli.mjs' ?
  'From a fresh checkout, run npm ci --ignore-scripts in the QuantumShift folder first.\nTry the bundled app: node cli.mjs check-app --url http://127.0.0.1:3000/api/me --start "node examples/apps/both.mjs"' :
  'Try a bundled app in the browser: '+program+' open'}

What the app should do
  --accept both|rsa      both: also accept quantum-safe logins (default). rsa: only keep today's logins working.
  --new-alg ML-DSA-65    The quantum-safe key that joins the list: ${Object.keys(newSigners).join(', ')}. Default ${usualNew}.
  --unknown-keys         Also add made-up keys that no library knows. A good app skips them and keeps working.

Security
  --attacks              Also send forged logins that a safe app must refuse, such as one with no signature.
                         Only your own test copy on this computer can be tested.

How your app checks logins
  --alg ES256            How logins are signed today: ${Object.keys(signers).join(', ')}. Default RS256.
  --cookie NAME          Send the login in this cookie, not in an Authorization: Bearer header.
  --header NAME          Send the login in this header, without the word Bearer.
  --audience my-app      The audience in the login.
  --subject USER         The user in the login, for apps that look the user up. Use a made-up test user.
  --claims JSON          More details in the login, such as '{"role":"admin"}'.
  --login-length 1145    How long your real logins are, in characters before their last dot. Shorter test logins are padded to it.
                         Default ${usualLength}, as from a real login server. 0 turns the padding off.
  --type JWT|at+jwt      The type in the login.

How your app runs
  --container            Use host.docker.internal for the keys. Publish the app port on 127.0.0.1.
                         Pass JWKS_URL, ISSUER and AUDIENCE into the container with docker run -e.
  --processes 4          The app runs this many processes. Each login is sent often enough to reach them all.
  --start COMMAND        Let QuantumShift start your app, and restart it when the new key is added.
  --stop COMMAND         How to stop it, for example "docker compose down". Only needed if it runs in the background.
  --env NAME=VALUE       A setting for your app, with {keys}, {issuer} or {audience} in it. Repeat it for more.
                         Quote the whole setting in PowerShell, for example --env "OIDC_KEYS={keys}".

  --issuer-port 4310     The port that serves the test keys.
  --json                 Print the result as JSON.

Exit code 0: ready. 2: not ready or not proven. 1: the check could not run.`;
const wrong = 'Run '+program+' check-app --help to see the options.';
const words = {pass:'Passed    ',fail:'Failed    ',unproven:'Not proven'};
const titles = {READY:'Ready',NOT_READY:'Not ready',NOT_PROVEN:'Not proven',SETUP:'Not tested'};
const text = {type:'string'}, flag = {type:'boolean',default:false};

export async function command(args) {
  let values;
  try {
    ({values} = parseArgs({args, options:{url:text,accept:{...text,default:'both'},audience:{...text,default:'my-app'},claims:{...text,default:'{}'},'login-length':{...text,default:String(usualLength)},
      alg:{...text,default:'RS256'},cookie:text,header:text,subject:text,type:{...text,default:'JWT'},container:flag,attacks:flag,'new-alg':{...text,default:usualNew},'unknown-keys':flag,processes:{...text,default:'1'},
      start:text,stop:text,env:{...text,multiple:true,default:[]},'issuer-port':{...text,default:'4310'},json:flag,help:flag}}));
  } catch (error) { throw Error(error.message+'\n'+wrong); }
  if (values.help) return console.log(usage);
  const port = Number(values['issuer-port']), processes = Number(values.processes), loginLength = Number(values['login-length'] || NaN);
  const refuse = message => { throw Error(message+'\n'+wrong); };
  if (!values.url) refuse('Add --url with a page that only works after sign-in.');
  if (!['both','rsa'].includes(values.accept)) refuse('--accept must be both or rsa.');
  if (!['JWT','at+jwt'].includes(values.type)) refuse('--type must be JWT or at+jwt.');
  if (!Number.isInteger(port) || port<0 || port>65535) refuse('--issuer-port must be a port number.');
  if (!Number.isInteger(processes) || processes<1 || processes>32) refuse('--processes must be from 1 to 32.');
  if (!isLength(loginLength)) refuse('--login-length must be from 0 to '+longestLength+'.');
  if (!values.start && (values.stop || values.env.length)) refuse('--stop and --env only work with --start.');
  let claims;
  try { claims = JSON.parse(values.claims); } catch { throw Error('Extra claims must be one JSON object.'); }
  const target = parseTarget(values.url), carry = carrier(values);
  const { createIssuer } = await import('./issuer.mjs');
  const issuer = await createIssuer({port, audience:values.audience, claims, type:values.type, alg:values.alg, newAlg:values['new-alg'], loginLength, container:values.container, ...(values.subject && {subject:values.subject})});
  const say = values.json ? ()=>{} : line=>console.log(line);
  // With --json, only the result goes to standard output.
  const tell = values.json ? line=>console.error(line) : say;
  const {jwksUrl, issuer:name, audience} = issuer.settings;
  let app;
  // The app runs in its own process group, so Ctrl+C here does not reach it.
  const quit = async () => { try { await app?.stop(); } catch { app.kill(); } process.exit(1); };
  try {
    // Settings that the person gave can be secrets. Very short ones, such as 1 or yes, would hide too much.
    const hide = values.env.map(pair=>pair.slice(pair.indexOf('=')+1)).filter(value=>value.length>3 && !/\{(keys|issuer|audience)\}/.test(value));
    if (values.start) app = manage({command:values.start, stopCommand:values.stop, env:environment(values.env,issuer.settings), target, hide});
    if (app) for (const signal of ['SIGINT','SIGTERM']) process.once(signal,quit);
    if (app) {
      say('\nStarting your app. What it prints stays hidden, unless it does not start.\n');
      if (!await app.start()) throw Error('Your app did not answer at '+target.origin+'. '+app.why());
    } else say('\nSet these in your test copy, then restart it. Your setting names may differ.\n  JWKS_URL='+jwksUrl+'\n  ISSUER='+name+'\n  AUDIENCE='+audience);
    if (values.container && process.platform==='linux') say('\nOn Linux, start the container with --add-host host.docker.internal:host-gateway');
    say('\nTesting '+target.origin+reportPath(target)+'\n');
    let result, waiting = '';
    for await (const event of checkApp({target, issuer, mode:values.accept, carry, processes, restart:app && app.restart, attack:values.attacks, unknownKeys:values['unknown-keys']})) {
      if (event.type==='waiting' && waiting!==event.for+event.fetched) {
        waiting = event.for+event.fetched;
        say('  Waiting for your app to '+(event.for==='first-list' ? 'read the test keys' : event.fetched ? 'use the new key list it fetched' : 'read the new key list')+', up to '+event.limit/1000+' s.'+(app ? '' : ' Restart your test copy to continue at once.'));
      }
      if (event.type==='restart') say('  The key list has changed. Restarting your app');
      if (event.type==='restarted' && !event.back) tell('  Your app did not start again. '+app.why());
      if (event.type==='order') { waiting = ''; say('  Trying once more, with the new key last in the list'); }
      if (event.type==='check') {
        const {id,result:outcome,status,reason,mixed} = event.check;
        say('  '+words[outcome]+'  '+loginName(id,values.alg).padEnd(34)+(reason==='RECOVERED' ? 'change unconfirmed' : reason ? 'not sent' : mixed ? 'mixed answers' : status ?? 'no answer'));
      }
      if (event.type==='attack') {
        const {id,result:outcome,reason,attempts} = event.attack;
        if (id===attacks[0].id) say('\n  Forged logins, which the app should refuse');
        say('  '+words[outcome]+'  '+attacks.find(attack=>attack.id===id).name.padEnd(38)+(reason==='FETCHED' ? 'opened the address' : [...new Set(attempts.map(({status})=>status ?? 'no answer'))].join(', ')));
      }
      if (event.type==='unknown') {
        const {id,result:outcome,reason,status} = event.unknown;
        if (id===unknownKinds[0].id) say('\n  Made-up keys in the list, which the app should skip');
        say('  '+words[outcome]+'  '+unknownKinds.find(kind=>kind.id===id).name.padEnd(38)+(reason==='MIXED' ? 'mixed answers' : status ?? (outcome==='fail' ? 'no answer' : 'not tested')));
      }
      if (event.type==='done') result = event.result;
    }
    if (values.json) console.log(JSON.stringify(result,null,2));
    if (result.verdict==='SETUP') {
      const {title,text} = setupHelp(result.setup);
      say(titles.SETUP+'. '+title+'\n'+text);
      process.exitCode = 1;
      return;
    }
    const {headline,summary,cause,steps} = explain(result);
    say('\n'+titles[result.verdict]+'. '+headline+'\n'+summary+(cause ? '\nLikely cause: '+cause : ''));
    steps.forEach(([title,text],i)=>say('  '+(i+1)+'. '+title+'. '+text));
    if (result.attacks?.verdict==='LETS_IN') {
      say('\nForged logins that got through');
      for (const {name,rule,text,through} of explainAttacks(result.attacks).filter(({result})=>result==='fail')) say('  '+name+' ('+rule+'). '+text+(through.length ? '\n    Worked with: '+through.join('; ') : ''));
    }
    if (result.unknown?.verdict==='BREAKS') {
      say('\nMade-up keys that stopped normal logins');
      for (const {name,text} of explainUnknown(result).filter(({result})=>result==='fail')) say('  '+name+'. '+text);
    }
    if (processes>1) say('Each login was sent several times to reach your '+processes+' processes. That is a strong hint, not proof that every one was reached.');
    if (result.verdict!=='READY') process.exitCode = 2;
  } finally {
    for (const signal of ['SIGINT','SIGTERM']) process.removeListener(signal,quit);
    try { await app?.stop(); } finally { await issuer.close(); }
  }
}
