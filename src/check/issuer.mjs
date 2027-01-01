// A local stand-in for a login server. It publishes test public keys and signs test logins. Private keys stay in memory.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { inLogin, isLength, isRsa, longestLength, newSigners, signers, usualLength, usualNew } from './decide.mjs';
import { forge, strangerList } from './attacks.mjs';
import { makeUnknown } from './unknown.mjs';

const standard = ['iss','aud','sub','iat','exp','nbf'];
const lifetime = 600;
const now = () => Math.floor(Date.now()/1000);

function checkClaims(claims) {
  if (claims===null || typeof claims!=='object' || Array.isArray(claims)) throw Error('Extra claims must be one JSON object.');
  const used = standard.filter(name=>Object.hasOwn(claims,name));
  if (used.length) throw Error('Extra claims cannot replace '+used.join(', ')+'.');
  if (Buffer.byteLength(JSON.stringify(claims))>2048) throw Error('Extra claims can be up to 2 KB.');
  return structuredClone(claims);
}
function checkLength(length) {
  if (!isLength(length)) throw Error('The login length must be from 0 to '+longestLength+'.');
  return length;
}
async function makeKey(alg, prefix) {
  const pair = await generateKeyPair(alg);
  // A new name for every key. Apps that remember keys by name must never see one name with two keys.
  const kid = prefix+'-'+randomBytes(3).toString('hex');
  return {alg, kid, privateKey:pair.privateKey, jwk:{...await exportJWK(pair.publicKey), alg, kid, use:'sig'}};
}

// Docker Desktop passes this name on to this computer. On Linux the container needs an extra setting for it.
export const containerHost = 'host.docker.internal';
// On Linux a container reaches this computer through Docker's own network, so the keys must be served there too.
// Only containers and this computer can use that address.
// Node does not list this network while no container runs, so Docker has to say its address.
async function bridge() {
  if (process.platform!=='linux' || !existsSync('/sys/class/net/docker0')) return null;
  try {
    const {stdout} = await promisify(execFile)('docker',['network','inspect','bridge','--format','{{(index .IPAM.Config 0).Gateway}}'],{timeout:5000});
    return /^\d+(\.\d+){3}$/.test(stdout.trim()) ? stdout.trim() : null;
  } catch { return null; }
}
function checkNew(alg) {
  if (!Object.hasOwn(newSigners,alg)) throw Error('A new key of the kind '+alg+' is not supported. Choose one of '+Object.keys(newSigners).join(', ')+'.');
  return alg;
}
const prefix = alg => isRsa(alg) ? 'rsa' : alg.toLowerCase();

export async function createIssuer({port=4310, audience='my-app', claims={}, type='JWT', alg='RS256', newAlg=usualNew, subject='quantumshift-test-user', container=false, loopbackOnly=false, loginLength=usualLength}={}) {
  let extra = checkClaims(claims), typ = type, sub = subject, signer = alg, newSigner = checkNew(newAlg), wanted = checkLength(loginLength), reader = null;
  const readers = new Set();
  // The key that signs logins today, and a stranger's key of the same kind. Made once for each kind.
  const pairs = new Map();
  async function pairFor(kind) {
    if (!Object.hasOwn(signers,kind)) throw Error('Logins signed with '+kind+' are not supported. Choose one of '+Object.keys(signers).join(', ')+'.');
    if (!pairs.has(kind)) pairs.set(kind,await Promise.all([makeKey(kind,prefix(kind)),makeKey(kind,'stranger')]));
    return pairs.get(kind);
  }
  let [usual,stranger] = await pairFor(signer);
  let quantum = null, spare = null, otherQuantum = null, published = [usual], read = false, inside = null;

  const answer = (req,res)=>{
    const send = body => res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body));
    const path = req.url.split('?')[0];
    if (req.method!=='GET') return res.writeHead(405).end();
    if (path==='/keys' || path==='/.well-known/jwks.json') {
      if (req.headers['sec-fetch-mode']!=='navigate') { read = true; readers.add(reader); }
      return send({keys:published.map(key=>key.jwk)});
    }
    if (path==='/.well-known/openid-configuration') return send({
      issuer:settings.issuer, jwks_uri:settings.jwksUrl,
      authorization_endpoint:settings.issuer+'/authorize', token_endpoint:settings.issuer+'/token',
      response_types_supported:['code'], subject_types_supported:['public'],
      id_token_signing_alg_values_supported:published.filter(key=>key.alg).map(key=>key.alg)
    });
    res.writeHead(404).end();
  };
  const server = createServer(answer);
  server.listen(port,'127.0.0.1');
  try { await once(server,'listening'); }
  catch (error) {
    if (error.code==='EADDRINUSE') throw Error('Port '+port+' is already in use. QuantumShift may already be running. Close it, or choose another port with --issuer-port.');
    throw error;
  }
  const bound = server.address().port;
  const settings = {issuer:null, jwksUrl:null, audience, port:bound};
  async function serveTo(containers) {
    // Open from the start, so that a container can read the keys before the first run.
    const address = inside || loopbackOnly ? null : await bridge();
    if (address) {
      const second = createServer(answer).listen(bound,address);
      try { await once(second,'listening'); inside = second; }
      catch (error) { if (containers) throw Error('Port '+bound+' is already in use on Docker’s network. Choose another port with --issuer-port.',{cause:error}); }
    }
    settings.issuer = 'http://'+(containers ? containerHost : '127.0.0.1')+':'+bound;
    settings.jwksUrl = settings.issuer+'/keys';
  }
  try { await serveTo(container); }
  catch (error) { server.close(); throw error; }

  // kid null leaves the key name out. length is the least number of characters before the signature.
  async function sign(key, {kid=key.kid, issued=now(), claims:more={}, header={}, length=wanted}={}) {
    const claims = {...extra, iss:settings.issuer, aud:settings.audience, sub, iat:issued, exp:issued+lifetime, ...more}, head = {alg:key.alg, ...(kid!==null && {kid}), typ, ...header};
    // One neutral detail fills the gap, so that an app does not act on it. Base64 turns three bytes into four characters.
    const gap = length-1-inLogin(Buffer.byteLength(JSON.stringify(head)))-inLogin(Buffer.byteLength(JSON.stringify({...claims,pad:''})));
    const token = await new SignJWT({...claims, ...(gap>0 && {pad:'x'.repeat(Math.round(gap*3/4))})}).setProtectedHeader(head).sign(key.privateKey);
    return {token, alg:key.alg, kid, signature:Buffer.from(token.split('.')[2],'base64url').length};
  }
  async function login(kind) {
    switch (kind) {
      case 'rsa': return sign(usual);
      case 'quantum': return sign(quantum);
      // Only the new list holds this key, so accepting it shows that the app uses that list.
      case 'spare': return sign(spare);
      case 'expired': return sign(usual,{issued:now()-lifetime-600});
      case 'fake': return sign(stranger,{kid:usual.kid});
      case 'expired-quantum': return sign(quantum,{issued:now()-lifetime-600});
      case 'fake-quantum':
        otherQuantum ??= await makeKey(newSigner,'stranger');
        return sign(otherQuantum,{kid:quantum.kid});
      case 'unlisted': return sign(usual,{kid:prefix(signer)+'-'+randomBytes(3).toString('hex')});
      case 'padded': {
        // As long as the quantum-safe login, with the short signature of today's key.
        return sign(usual,{length:(await sign(quantum)).token.length-1-inLogin(signers[signer])});
      }
      default: throw Error('Unknown login kind');
    }
  }
  return {
    settings, login,
    // Forged logins of one kind, see attacks.mjs. quantumToo says that the app accepts the new key as well.
    forged:(id,{quantumToo=false,listAddress}={})=>forge(id,{good:sign, keys:quantumToo ? [usual,quantum] : [usual], published:published.filter(key=>key!==spare), stranger, listAddress}),
    strangerList:()=>strangerList(stranger.jwk,{host:new URL(settings.issuer).hostname, inside:inside?.address().address}),
    get alg() { return signer; },
    get newAlg() { return newSigner; },
    get loginLength() { return wanted; },
    async configure(next) {
      const claims = checkClaims(next.claims), fresh = checkNew(next.newAlg ?? usualNew), length = checkLength(next.loginLength ?? usualLength), pair = await pairFor(next.alg ?? 'RS256');
      await serveTo(Boolean(next.container));
      extra = claims; settings.audience = next.audience; typ = next.type; sub = next.subject || subject;
      signer = next.alg ?? 'RS256'; [usual,stranger] = pair;
      newSigner = fresh; wanted = length; otherQuantum = null;
    },
    async begin(app) {
      [quantum,spare] = await Promise.all([makeKey(newSigner,'pq'),makeKey(signer,'spare')]);
      reader = app; published = [usual]; read = false;
    },
    publishNew({newFirst=false}={}) { published = newFirst ? [quantum,usual,spare] : [usual,spare,quantum]; read = false; },
    // Made-up keys first, see unknown.mjs. The quantum-safe key is left out, so that only they can be the cause of a failure.
    // The spare key is new each time. Accepting it shows that the app uses this list and not the one before.
    async publishUnknown(ids) {
      spare = await makeKey(signer,'spare');
      published = [...ids.map(makeUnknown),usual,spare]; read = false;
    },
    // For the list as it is now, and for any list this app has fetched since the issuer started.
    wasRead:()=>read,
    wasEverRead:()=>readers.has(reader),
    names:()=>published.map(key=>key.kid),
    async close() { for (const one of [server,inside]) { one?.close(); one?.closeAllConnections(); } }
  };
}
