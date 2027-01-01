// Puts authentik itself under QuantumShift's check. The page /api/me opens only if authentik accepts the login
// as a login from a trusted source ("JWT federation"). authentik fetches the key list and checks the signature, not this file.
// run.mjs creates the source and the provider, and passes their names.
import { main, serve } from '../../examples/apps/serve.mjs';
import { fetchKeys, origin } from './authentik.mjs';

const {SOURCE,CLIENT_ID,KEYS_FOR_AUTHENTIK} = process.env;
await main('authentik as the app under test',({port})=>serve(async token=>{
  await fetchKeys(SOURCE,KEYS_FOR_AUTHENTIK);
  const answer = await fetch(origin+'/application/o/token/',{method:'POST', body:new URLSearchParams({grant_type:'client_credentials', client_id:CLIENT_ID, scope:'openid',
    client_assertion_type:'urn:ietf:params:oauth:client-assertion-type:jwt-bearer', client_assertion:token})});
  if (!answer.ok) throw Error('authentik refused the login');
},{port}));
