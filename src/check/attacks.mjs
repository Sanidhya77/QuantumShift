// Forged logins that a safe app must refuse. They go to the person's own test copy, with throwaway keys.
// Each one breaks a single rule of RFC 8725, the security advice for JWT logins, or of the JWT standard itself.
import { createHmac, createPublicKey } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { meaning } from './decide.mjs';

const rfc = 'https://www.rfc-editor.org/rfc/rfc8725#section-';
export const attacks = Object.freeze([
  {id:'unsigned', name:'Login with no signature', rule:'RFC 8725, 3.2', link:rfc+'3.2', harm:'Anyone can write a login for any user, without a key.', fix:'Allow only the algorithms you use, and never “none”.'},
  {id:'changed', name:'Login changed after signing', rule:'RFC 8725, 3.3', link:rfc+'3.3', harm:'A signed-in user can become any other user.', fix:'Verify the signature before you read anything from the login.'},
  {id:'public-secret', name:'Public key used as a password', rule:'RFC 8725, 3.1', link:rfc+'3.1', harm:'Anyone can sign logins, because the key list is public.', fix:'Tie each key to one algorithm, and never allow HS256 beside public keys.'},
  {id:'own-key', name:'Login that brings its own key', rule:'RFC 8725, 3.10', link:rfc+'3.10', harm:'An attacker signs with their own key and the app trusts it.', fix:'Take keys only from your key list. Ignore “jwk” in the login.'},
  {id:'own-list', name:'Login that points to another key list', rule:'RFC 8725, 3.10', link:rfc+'3.10', harm:'An attacker hosts the keys, or makes your server open addresses for them.', fix:'Use one fixed key address. Ignore “jku” in the login.'},
  {id:'other-app', name:'Login made for another app', rule:'RFC 8725, 3.9', link:rfc+'3.9', harm:'A login stolen from, or given to, another app also opens this one.', fix:'Check that the audience (aud) is your app.'},
  {id:'other-issuer', name:'Login from another issuer', rule:'RFC 8725, 3.8', link:rfc+'3.8', harm:'A login made by a service you did not choose is trusted.', fix:'Check that the issuer (iss) is your login server.'},
  {id:'too-early', name:'Login that is not valid yet', rule:'RFC 7519, 4.1.5', link:'https://www.rfc-editor.org/rfc/rfc7519#section-4.1.5', harm:'A login works outside the time it was made for.', fix:'Check the start time (nbf), with a minute or two of clock difference at most.'}
]);

const strangerName = 'not-in-your-list';
const encode = value => Buffer.from(typeof value==='string' ? value : JSON.stringify(value)).toString('base64url');
const decode = part => JSON.parse(Buffer.from(part,'base64url'));

// The forms in which an app may hand a public key to its login library. Any of them could become an HMAC password.
export function publicForms(jwk) {
  if (jwk.kty==='AKP') return {bytes:Buffer.from(jwk.pub,'base64url'), text:jwk.pub};
  const key = createPublicKey({key:jwk,format:'jwk'}), forms = {};
  // The attack needs the exact text that the app gives its library, so the common PEM form and the older one for RSA are tried.
  for (const [name,type] of [['PEM','spki'],...(jwk.kty==='RSA' ? [['older RSA PEM','pkcs1']] : [])]) {
    const pem = key.export({type,format:'pem'});
    forms[name] = pem;
    forms[name+' without its last line break'] = pem.trimEnd();
  }
  return forms;
}

// good() signs a valid login, with changes if asked. keys are the ones that the app accepts at this moment.
// published also holds keys that the app does not accept yet, because a public key can become a password before that.
export async function forge(id, {good, keys, published, stranger, listAddress}) {
  const made = [], add = (token,how) => made.push({token,how});
  for (const key of id==='public-secret' ? published : keys) {
    const [head,body] = (await good(key)).token.split('.'), header = decode(head), claims = decode(body);
    switch (id) {
      case 'unsigned':
        // Some old libraries compared the name with "none" exactly, so another spelling got through.
        if (key===keys[0]) for (const alg of ['none','None','NONE']) add(encode({...header,alg})+'.'+body+'.','alg '+alg);
        add(head+'.'+body+'.',key.alg+', signature removed');
        break;
      case 'changed': {
        // A change that no app looks up. With another user name, a missing user could hide a missing signature check.
        const [,,signature] = (await good(key)).token.split('.');
        add(head+'.'+encode({...claims,iat:claims.iat-1})+'.'+signature,key.alg);
        break;
      }
      case 'public-secret':
        for (const [form,secret] of Object.entries(publicForms(key.jwk))) {
          const start = encode({...header,alg:'HS256'})+'.'+body;
          add(start+'.'+createHmac('sha256',secret).update(start).digest('base64url'),'HS256 with the '+key.alg+' key as '+form);
        }
        break;
      case 'own-key': {
        const {kty,crv,x,y,n,e} = stranger.jwk;
        // One with a known key name and one without, because apps look the key up in different ways.
        if (key===keys[0]) for (const kid of [key.kid,null]) add((await good(stranger,{kid,header:{jwk:JSON.parse(JSON.stringify({kty,crv,x,y,n,e}))}})).token,'jwk in the header'+(kid ? '' : ', no key name'));
        break;
      }
      case 'own-list':
        if (key===keys[0]) add((await good(stranger,{kid:strangerName,header:{jku:listAddress}})).token,'jku in the header');
        break;
      case 'other-app': add((await good(key,{claims:{aud:'quantumshift-another-app'}})).token,key.alg); break;
      case 'other-issuer': add((await good(key,{claims:{iss:'https://another-issuer.invalid'}})).token,key.alg); break;
      case 'too-early': add((await good(key,{claims:{nbf:Math.floor(Date.now()/1000)+3600,exp:Math.floor(Date.now()/1000)+7200}})).token,key.alg); break;
      default: throw Error('Unknown attack');
    }
  }
  return made;
}

// The attacker's own key list, at an address that no setting mentions.
// host and inside are how a container reaches this computer, see issuer.mjs.
export async function strangerList(jwk, {host='127.0.0.1', inside=null}={}) {
  let read = false;
  const answer = (req,res) => { read = true; res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({keys:[{...jwk,kid:strangerName}]})); };
  const servers = [];
  const close = () => { for (const server of servers) { server.close(); server.closeAllConnections(); } };
  const listen = async (port,address) => { const server = createServer(answer).listen(port,address); await once(server,'listening'); servers.push(server); return server.address().port; };
  try {
    const port = await listen(0,'127.0.0.1');
    if (inside) await listen(port,inside);
    return {address:'http://'+host+':'+port+'/keys', wasRead:()=>read, close};
  } catch (error) { close(); throw error; }
}

// answers holds one list of answers for each forged login. Only a clear refusal of every one is a pass.
export function judgeAttack(answers, {fetched=false}={}) {
  const got = answers.flat().map(meaning);
  if (got.includes('accepted')) return {result:'fail', reason:'ACCEPTED'};
  if (fetched) return {result:'fail', reason:'FETCHED'};
  return got.every(kind=>kind==='refused') ? {result:'pass', reason:null} : {result:'unproven', reason:'UNCLEAR'};
}

export const attackVerdict = list => list.some(({result})=>result==='fail') ? 'LETS_IN' : list.length===attacks.length && list.every(({result})=>result==='pass') ? 'HELD' : 'NOT_PROVEN';
