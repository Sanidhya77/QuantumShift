// A local stand-in for a login server. It publishes test public keys and signs test logins. Private keys stay in memory.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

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
async function makeKey(alg, prefix) {
  const pair = await generateKeyPair(alg);
  // A new name for every key. Apps that remember keys by name must never see one name with two keys.
  const kid = prefix+'-'+randomBytes(3).toString('hex');
  return {alg, kid, privateKey:pair.privateKey, jwk:{...await exportJWK(pair.publicKey), alg, kid, use:'sig'}};
}

export async function createIssuer({port=4310, audience='my-app', claims={}, type='JWT'}={}) {
  let extra = checkClaims(claims), typ = type, reader = null;
  const readers = new Set();
  const rsa = await makeKey('RS256','rsa');
  const stranger = await makeKey('RS256','stranger');
  let quantum = null, spare = null, published = [rsa], read = false;

  const server = createServer((req,res)=>{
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
      id_token_signing_alg_values_supported:published.map(key=>key.alg)
    });
    res.writeHead(404).end();
  });
  server.listen(port,'127.0.0.1');
  try { await once(server,'listening'); }
  catch (error) {
    if (error.code==='EADDRINUSE') throw Error('Port '+port+' is already in use. QuantumShift may already be running. Close it, or choose another port with --issuer-port.');
    throw error;
  }
  const origin = 'http://127.0.0.1:'+server.address().port;
  const settings = {issuer:origin, jwksUrl:origin+'/keys', audience, port:server.address().port};

  async function sign(key, {kid=key.kid, issued=now(), claims:more={}}={}) {
    const token = await new SignJWT({...extra, ...more}).setProtectedHeader({alg:key.alg, kid, typ})
      .setIssuer(origin).setAudience(settings.audience).setSubject('quantumshift-test-user')
      .setIssuedAt(issued).setExpirationTime(issued+lifetime).sign(key.privateKey);
    return {token, alg:key.alg, kid, signature:Buffer.from(token.split('.')[2],'base64url').length};
  }
  async function login(kind) {
    switch (kind) {
      case 'rsa': return sign(rsa);
      case 'quantum': return sign(quantum);
      // Only the new list holds this RSA key, so accepting it shows that the app uses that list.
      case 'spare': return sign(spare);
      case 'expired': return sign(rsa,{issued:now()-lifetime-600});
      case 'fake': return sign(stranger,{kid:rsa.kid});
      case 'unlisted': return sign(rsa,{kid:'rsa-'+randomBytes(3).toString('hex')});
      case 'padded': {
        // Base64 turns three bytes into four characters, so the added claim is three quarters of the gap.
        const gap = (await sign(quantum)).token.length-(await sign(rsa,{claims:{pad:''}})).token.length;
        return sign(rsa,{claims:{pad:'x'.repeat(Math.max(0,Math.round(gap*3/4)))}});
      }
      default: throw Error('Unknown login kind');
    }
  }
  return {
    settings, login,
    configure(next) { extra = checkClaims(next.claims); settings.audience = next.audience; typ = next.type; },
    async begin(app) {
      [quantum,spare] = await Promise.all([makeKey('ML-DSA-44','pq'),makeKey('RS256','spare')]);
      reader = app; published = [rsa]; read = false;
    },
    publishNew() { published = [rsa,quantum,spare]; read = false; },
    // For the list as it is now, and for any list this app has fetched since the issuer started.
    wasRead:()=>read,
    wasEverRead:()=>readers.has(reader),
    names:()=>published.map(key=>key.kid),
    async close() { server.close(); server.closeAllConnections(); }
  };
}
