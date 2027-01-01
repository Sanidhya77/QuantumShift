// Talks to the throwaway authentik from start.sh: sets it up through its API and signs a person in, as a browser would.
import { readFileSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const origin = 'http://127.0.0.1:9000';
const env = Object.fromEntries(readFileSync(fileURLToPath(new URL('../../tmp/authentik/env',import.meta.url)),'utf8').trim().split('\n').map(line=>{ const at = line.indexOf('='); return [line.slice(0,at),line.slice(at+1)]; }));

export async function api(method, path, body) {
  const answer = await fetch(origin+'/api/v3/'+path,{method, headers:{Authorization:'Bearer '+env.AUTHENTIK_BOOTSTRAP_TOKEN, ...(body && {'Content-Type':'application/json'})}, ...(body && {body:JSON.stringify(body)})});
  const text = await answer.text();
  if (!answer.ok) throw Error(method+' '+path+' answered '+answer.status+'\n'+text.slice(0,500));
  return text ? JSON.parse(text) : null;
}
export async function ready(seconds=150) {
  for (const end = Date.now()+seconds*1000;;) {
    // The default flows come from authentik's own setup files, a little after the API answers.
    try { const wanted = ['default-provider-authorization-implicit-consent','default-provider-invalidation-flow','default-authentication-flow']; const {results} = await api('GET','flows/instances/?page_size=100'); if (wanted.every(slug=>results.some(flow=>flow.slug===slug)) && await scopes()) return; } catch {}
    if (Date.now()>end) throw Error('authentik did not get ready.');
    await new Promise(done=>setTimeout(done,2000));
  }
}
const flow = async slug => (await api('GET','flows/instances/'+slug+'/')).pk;
async function scopes() {
  const {results} = await api('GET','propertymappings/provider/scope/?page_size=100');
  const found = results.filter(({managed})=>/scope-(openid|email|profile)$/.test(managed ?? '')).map(({pk})=>pk);
  return found.length===3 && found;
}
export async function certificate(alg) {
  return (await api('POST','crypto/certificatekeypairs/generate/',{common_name:'qs-'+alg+'-'+randomBytes(3).toString('hex'), validity_days:30, alg})).pk;
}
export const redirect = 'http://127.0.0.1:3999/callback';
export async function createApp(name, signingKey, more={}) {
  const slug = name+'-'+randomBytes(3).toString('hex');
  const provider = await api('POST','providers/oauth2/',{name:slug, client_type:'public', client_id:slug, signing_key:signingKey, access_token_validity:'hours=1',
    authorization_flow:await flow('default-provider-authorization-implicit-consent'), invalidation_flow:await flow('default-provider-invalidation-flow'),
    redirect_uris:[{matching_mode:'strict',url:redirect}], property_mappings:await scopes(), grant_types:['authorization_code','client_credentials'], ...more});
  const application = await api('POST','core/applications/',{name:slug, slug, provider:provider.pk});
  return {id:provider.pk, application:application.pk, slug, clientId:slug, keys:origin+'/application/o/'+slug+'/jwks/', issuer:origin+'/application/o/'+slug+'/'};
}
export const signWith = (app, signingKey) => api('PATCH','providers/oauth2/'+app.id+'/',{signing_key:signingKey});

// A source whose logins authentik accepts. authentik checks these addresses again on every change, but the test never uses them.
const source = {provider_type:'openidconnect', authorization_url:'http://127.0.0.1/unused', access_token_url:'http://127.0.0.1/unused', profile_url:'http://127.0.0.1/unused'};
export const createSource = slug => api('POST','sources/oauth/',{...source, name:slug, slug, consumer_key:'unused', consumer_secret:'unused', oidc_jwks:{keys:[]}});
// authentik fetches a source's key list every three hours, and at once when the source is saved.
export const fetchKeys = (slug, address) => api('PATCH','sources/oauth/'+slug+'/',{...source, oidc_jwks_url:address});
// The rule that authentik's guide suggests for such logins, here for the issuer and the audience.
export async function allowOnly(app, {issuer,audience}) {
  const policy = await api('POST','policies/expression/',{name:app.slug+'-claims', expression:'login = request.context.get("oauth_jwt", {})\nreturn login.get("iss") == '+JSON.stringify(issuer)+' and login.get("aud") == '+JSON.stringify(audience)});
  await api('POST','policies/bindings/',{target:app.application, policy:policy.pk, order:0, enabled:true});
}

export async function createPerson() {
  const username = 'student-'+randomBytes(3).toString('hex'), password = randomBytes(18).toString('base64url');
  const {pk} = await api('POST','core/users/',{username, name:'Test Student', email:username+'@example.test', is_active:true, type:'internal'});
  await api('POST','core/users/'+pk+'/set_password/',{password});
  return {username, password};
}

// The normal website sign-in: authorization code with PKCE, a name, a password, and the code swapped for tokens.
export async function signIn(app, person) {
  const jar = new Map();
  async function go(address, options={}) {
    const answer = await fetch(new URL(address,origin),{redirect:'manual', ...options, headers:{...options.headers, Cookie:[...jar].map(pair=>pair.join('=')).join('; ')}});
    for (const line of answer.headers.getSetCookie()) { const [pair] = line.split(';'), at = pair.indexOf('='); jar.set(pair.slice(0,at),pair.slice(at+1)); }
    return answer;
  }
  async function walk(page) {
    const slug = /\/if\/flow\/([^/]+)\//.exec(page.pathname)?.[1];
    if (!slug) throw Error('Expected a sign-in page, got '+page.pathname);
    const executor = '/api/v3/flows/executor/'+slug+'/?query='+encodeURIComponent(page.search.slice(1));
    let answer = await go(executor);
    for (let step = 0; step<8; step++) {
      // Each answered step redirects to the next one.
      while (answer.status>=300 && answer.status<400) answer = await go(answer.headers.get('location'));
      const challenge = await answer.json(), component = challenge.component;
      if (component==='xak-flow-redirect') return new URL(challenge.to,origin);
      const reply = component==='ak-stage-identification' ? {uid_field:person.username} : component==='ak-stage-password' ? {password:person.password} : component==='ak-stage-user-login' ? {remember_me:false} : null;
      if (!reply || challenge.response_errors) throw Error('The sign-in stopped at '+component+' '+JSON.stringify(challenge.response_errors ?? {}));
      answer = await go(executor,{method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({component,...reply})});
    }
    throw Error('The sign-in took too many steps.');
  }
  const verifier = randomBytes(32).toString('base64url'), state = randomBytes(8).toString('hex');
  let at = new URL('/application/o/authorize/?'+new URLSearchParams({response_type:'code', client_id:app.clientId, redirect_uri:redirect, scope:'openid email profile', state, nonce:randomBytes(8).toString('hex'), code_challenge:createHash('sha256').update(verifier).digest('base64url'), code_challenge_method:'S256'}),origin);
  for (let step = 0; step<10 && !at.href.startsWith(redirect); step++) {
    if (at.pathname.startsWith('/if/flow/')) { at = await walk(at); continue; }
    const answer = await go(at);
    const next = answer.headers.get('location');
    if (!next) throw Error('The sign-in stopped at '+at.pathname+' with '+answer.status);
    at = new URL(next,at);
  }
  if (at.searchParams.get('state')!==state || !at.searchParams.get('code')) throw Error('authentik gave no code: '+at.search);
  const answer = await fetch(origin+'/application/o/token/',{method:'POST', body:new URLSearchParams({grant_type:'authorization_code', code:at.searchParams.get('code'), redirect_uri:redirect, client_id:app.clientId, code_verifier:verifier})});
  const tokens = await answer.json();
  if (!answer.ok) throw Error('The code was refused: '+JSON.stringify(tokens));
  return tokens;
}
