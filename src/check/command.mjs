// node cli.mjs check-app
import { parseArgs } from 'node:util';
import { createIssuer } from './issuer.mjs';
import { parseTarget } from './target.mjs';
import { checkApp } from './run.mjs';
import { explain, setupHelp } from './advice.mjs';
import { logins } from './decide.mjs';

const usage = 'Usage: node cli.mjs check-app --url http://localhost:3000/api/me [--accept both|rsa] [--audience my-app] [--claims JSON] [--issuer-port 4310] [--json]';
const words = {pass:'Passed    ',fail:'Failed    ',unproven:'Not proven'};
const titles = {READY:'Ready',NOT_READY:'Not ready',NOT_PROVEN:'Not proven',SETUP:'Not tested'};

export async function command(args) {
  let values;
  try {
    ({values} = parseArgs({args, options:{url:{type:'string'},accept:{type:'string',default:'both'},audience:{type:'string',default:'my-app'},
      claims:{type:'string',default:'{}'},'issuer-port':{type:'string',default:'4310'},json:{type:'boolean',default:false}}}));
  } catch { throw Error(usage); }
  const port = Number(values['issuer-port']);
  if (!values.url || !['both','rsa'].includes(values.accept) || !Number.isInteger(port) || port<0 || port>65535) throw Error(usage);
  let claims;
  try { claims = JSON.parse(values.claims); } catch { throw Error('Extra claims must be one JSON object.'); }
  const target = parseTarget(values.url);
  const issuer = await createIssuer({port, audience:values.audience, claims});
  const say = values.json ? ()=>{} : line=>console.log(line);
  const {jwksUrl, issuer:name, audience} = issuer.settings;
  try {
    say('\nSet these in your test copy, then restart it. Your setting names may differ.\n  JWKS_URL='+jwksUrl+'\n  ISSUER='+name+'\n  AUDIENCE='+audience+'\n\nTesting '+target.origin+target.pathname+'\n');
    let result, waiting = '';
    for await (const event of checkApp({target, issuer, mode:values.accept})) {
      if (event.type==='waiting' && waiting!==event.for+event.fetched) {
        waiting = event.for+event.fetched;
        say('  Waiting for your app to '+(event.for==='first-list' ? 'read the test keys' : event.fetched ? 'use the new key list it fetched' : 'read the new key list')+', up to '+event.limit/1000+' s. Restart your test copy to continue at once.');
      }
      if (event.type==='check') {
        const {id,result:outcome,status} = event.check;
        say('  '+words[outcome]+'  '+logins.find(login=>login.id===id).name.padEnd(30)+(event.check.reason ? 'not sent' : status ?? 'no answer'));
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
    if (result.verdict!=='READY') process.exitCode = 2;
  } finally { await issuer.close(); }
}
