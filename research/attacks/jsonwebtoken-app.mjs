// A small app that checks logins with one installed release of jsonwebtoken. It names no allowed algorithms,
// which was the usual way to call it in 2015.
// KEY_FORM is how it hands the public key to the library: spki (default) or pkcs1, the older form for RSA.
//   MODULES=<folder where jsonwebtoken is installed> node research/attacks/jsonwebtoken-app.mjs
import { createPublicKey } from 'node:crypto';
import { createRequire } from 'node:module';
import { main, serve } from '../../examples/apps/serve.mjs';

const jwt = createRequire(process.env.MODULES+'/')('jsonwebtoken');
function start({jwksUrl,issuer,audience,...options}) {
  return serve(async token=>{
    const {keys} = await (await fetch(jwksUrl)).json(), {kid} = JSON.parse(Buffer.from(token.split('.')[0],'base64url'));
    const jwk = keys.find(key=>key.kid===kid && key.kty==='RSA');
    if (!jwk) throw Error('Unknown key');
    jwt.verify(token,createPublicKey({key:jwk,format:'jwk'}).export({type:process.env.KEY_FORM ?? 'spki',format:'pem'}),{issuer,audience});
  },options);
}
await main('App with jsonwebtoken',start);
