// Shared by the sample apps: one page that needs a login, at /api/me.
import { createServer } from 'node:http';
import { once } from 'node:events';

export const settings = {
  jwksUrl:process.env.JWKS_URL ?? 'http://127.0.0.1:4310/keys',
  issuer:process.env.ISSUER ?? 'http://127.0.0.1:4310',
  audience:process.env.AUDIENCE ?? 'my-app',
  port:Number(process.env.PORT ?? 3000),
  // For a container, HOST must be 0.0.0.0.
  host:process.env.HOST ?? '127.0.0.1',
  ...(process.env.LOGIN_COOKIE && {cookie:process.env.LOGIN_COOKIE}),
  ...(process.env.ALGORITHMS && {algorithms:process.env.ALGORITHMS.split(',')})
};

export async function serve(verify, {port, host='127.0.0.1', cookie, ...options}) {
  const server = createServer(options, async (req,res)=>{
    const token = cookie ? (req.headers.cookie ?? '').split('; ').find(part=>part.startsWith(cookie+'='))?.slice(cookie.length+1)
      : /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    try {
      if (!token) throw Error('No login');
      await verify(token);
      res.writeHead(200,{'Content-Type':'application/json'}).end('{"ok":true}');
    } catch { res.writeHead(401).end(); }
  });
  server.listen(port,host);
  await once(server,'listening');
  const url = 'http://127.0.0.1:'+server.address().port+'/api/me';
  return {url, close:async()=>{ const closed = once(server,'close'); server.close(); server.closeAllConnections(); await closed; }};
}
export async function main(name, start) {
  const {url} = await start(settings);
  console.log(name+' is running at '+url+'\nIt reads keys from '+settings.jwksUrl+'\nCtrl+C to stop');
}
