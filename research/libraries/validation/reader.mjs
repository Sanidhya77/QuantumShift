// One cold JS reader per observation. Only status labels cross back to the parent.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, sep } from 'node:path';

const {reader,version,url,token,issuer,audience} = JSON.parse(readFileSync(0,'utf8'));
const base = join(process.cwd(),'node_modules');
const load = createRequire(join(process.cwd(),'package.json'));
const names = reader==='jsonwebtoken' ? [reader,'jwks-rsa'] : [reader];
const actual = names.map(name=>{
  if (!load.resolve(name).startsWith(base+sep)) throw Error('Non-local dependency');
  return JSON.parse(readFileSync(join(base,name,'package.json'))).version;
}).join(' with ');
if (version!==actual) throw Error('Version mismatch');

async function read() {
  const options = {issuer,audience,algorithms:['RS256']};
  if (reader==='jose') {
    const {jwtVerify,createRemoteJWKSet} = load(reader);
    const result = await jwtVerify(token,createRemoteJWKSet(new URL(url)),options);
    return result.payload;
  }
  if (reader==='jsonwebtoken') {
    const keys = load('jwks-rsa')({jwksUri:url,cache:false});
    const resolveKey = (header,callback)=>keys.getSigningKey(header.kid)
      .then(key=>callback(null,key.getPublicKey()),callback);
    return new Promise((resolve,reject)=>load(reader).verify(token,resolveKey,options,
      (err,payload)=>err ? reject(err) : resolve(payload)));
  }
  if (reader!=='node-jose') throw Error('Unknown reader');
  const {JWK,JWS} = load(reader);
  const res = await fetch(url,{redirect:'error'});
  if (!res.ok) throw Error('Request failed');
  const keys = await JWK.asKeyStore(await res.json());
  const message = await JWS.createVerify(keys,{algorithms:['RS256']}).verify(token);
  return JSON.parse(message.payload);
}

try {
  const claims = await read();
  if (claims.iss!==issuer || claims.aud!==audience || claims.sub!=='repeat-user' || !(claims.exp>Date.now()/1000))
    throw Error('Unexpected claims');
  console.log('accepted');
} catch (error) {
  if (reader==='node-jose' && error.message==='unsupported key type') console.log('unsupported-key');
  else if ((reader==='node-jose' && error.message==='no key found') ||
    (reader==='jose' && error.code==='ERR_JWS_SIGNATURE_VERIFICATION_FAILED') ||
    (reader==='jsonwebtoken' && error.message==='invalid signature')) console.log('rejected');
  else console.log('inconclusive');
}
