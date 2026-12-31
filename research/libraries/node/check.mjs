// One login checked by one Node.js library, in a new process. Prints ACCEPTED or REFUSED with the reason.
import { createRequire } from 'node:module';
const {LIBRARY, MODULES, JWKS_URL, ISSUER, AUDIENCE, TOKEN} = process.env;
// BARE is for research/library-attacks: no allowed algorithm is named, where the library lets you leave it out.
const rs256 = name => process.env.BARE ? {} : {[name]:name==='tokenSigningAlg' ? 'RS256' : ['RS256']};
const load = createRequire(MODULES+'/');
const from = async name => import(load.resolve(name));

const checks = {
  async jose() {
    const {createRemoteJWKSet, jwtVerify} = await from('jose');
    await jwtVerify(TOKEN, createRemoteJWKSet(new URL(JWKS_URL)), {issuer:ISSUER, audience:AUDIENCE});
  },
  async 'jwks-rsa'() {
    const jwt = load('jsonwebtoken'), client = load('jwks-rsa')({jwksUri:JWKS_URL});
    const key = await client.getSigningKey(jwt.decode(TOKEN,{complete:true}).header.kid);
    jwt.verify(TOKEN, key.getPublicKey(), {...rs256('algorithms'), issuer:ISSUER, audience:AUDIENCE});
  },
  async 'express-oauth2-jwt-bearer'() {
    const {auth} = load('express-oauth2-jwt-bearer');
    const check = auth({jwksUri:JWKS_URL, issuer:ISSUER, audience:AUDIENCE, ...rs256('tokenSigningAlg')});
    const headers = {authorization:'Bearer '+TOKEN, host:'localhost:3000'};
    const request = {method:'GET', protocol:'http', originalUrl:'/api/me', url:'/api/me', headers, query:{}, is:()=>false, get:name=>headers[name.toLowerCase()]};
    await new Promise((resolve,reject)=>check(request,{},error=>error ? reject(error) : resolve()));
  },
  async 'get-jwks'() {
    const {createVerifier} = load('fast-jwt'), client = load('get-jwks')({jwksPath:new URL(JWKS_URL).pathname});
    const verify = createVerifier({key:async({header})=>client.getPublicKey({kid:header.kid, alg:header.alg, domain:ISSUER}), ...rs256('algorithms'), allowedIss:ISSUER, allowedAud:AUDIENCE});
    await verify(TOKEN);
  },
  async 'aws-jwt-verify'() {
    const Verifier = load('aws-jwt-verify').JwtVerifier ?? load('aws-jwt-verify/jwt-rsa').JwtRsaVerifier;
    const verifier = Verifier.create({issuer:ISSUER, audience:AUDIENCE, jwksUri:JWKS_URL});
    // It only downloads from HTTPS addresses, so the list is handed over as text.
    verifier.cacheJwks(await (await fetch(JWKS_URL)).json());
    await verifier.verify(TOKEN);
  },
  async 'node-jose'() {
    const {JWK, JWS} = load('node-jose');
    const store = await JWK.asKeyStore(await (await fetch(JWKS_URL)).json());
    await JWS.createVerify(store,rs256('algorithms')).verify(TOKEN);
  }
};
try { await checks[LIBRARY](); console.log('ACCEPTED'); }
catch (error) { console.log('REFUSED '+(error?.code ?? error?.name ?? 'Error')+': '+String(error?.message ?? error).split('\n')[0]); }
process.exit(0);
