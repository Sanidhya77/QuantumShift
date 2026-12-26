// Talks to one app on this computer. Nothing here can reach another machine.
import http from 'node:http';
import https from 'node:https';

const hosts = new Set(['localhost','127.0.0.1','[::1]']);
const loopback = [{address:'127.0.0.1',family:4},{address:'::1',family:6}];

export function parseTarget(input) {
  let url;
  try { url = new URL(input); } catch { throw Error('Enter a full address, such as http://localhost:3000/api/me.'); }
  if (!['http:','https:'].includes(url.protocol)) throw Error('The address must start with http:// or https://.');
  if (url.username || url.password) throw Error('Remove the user name and password from the address.');
  if (!hosts.has(url.hostname)) throw Error('The address must be on this computer. Use localhost, 127.0.0.1 or [::1].');
  if (url.href.length>2048) throw Error('The address is too long.');
  url.hash = '';
  return url;
}

// "localhost" always means this computer here, whatever the name service or hosts file says.
function lookup(name, options, done) {
  const list = loopback.filter(entry=>!options.family || entry.family===options.family);
  if (options.all) done(null,list); else done(null,list[0].address,list[0].family);
}

// Where the app looks for the login. Most take a bearer header, many websites use a cookie.
export function carrier({cookie, header}={}) {
  if (cookie && header) throw Error('Choose a cookie or a header, not both.');
  const name = cookie || header;
  if (name && (name.length>100 || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name))) throw Error('The '+(cookie ? 'cookie' : 'header')+' name can only hold letters, digits and signs such as - and _.');
  if (header && /^(host|connection|content-length|transfer-encoding|upgrade|expect|te|trailer|keep-alive|cookie)$/i.test(header)) throw Error('That header cannot carry a login.');
  if (cookie) return {cookie};
  // An app that names Authorization itself still expects the word Bearer.
  return header && header.toLowerCase()!=='authorization' ? {header} : {};
}
const loginHeader = (token, {cookie, header}) => cookie ? {Cookie:cookie+'='+token} : header ? {[header]:token} : {Authorization:'Bearer '+token};

// Resolves with the status only. The body is never read.
export function send(target, token, {timeout=8000, signal, carry={}}={}) {
  // URL instances are mutable. Validate a private copy at the transport boundary.
  target = parseTarget(target);
  const started = performance.now();
  return new Promise(resolve=>{
    let over = false;
    const finish = answer => { if (over) return; over = true; clearTimeout(timer); req.destroy(); resolve({...answer, ms:Math.round(performance.now()-started)}); };
    const req = (target.protocol==='https:' ? https : http).request(target, {
      method:'GET', agent:false, lookup, autoSelectFamily:true, maxHeaderSize:65536, signal,
      // A test copy often uses its own certificate. The connection cannot leave this computer.
      rejectUnauthorized:false,
      headers:{Accept:'application/json', 'User-Agent':'QuantumShift', ...(token ? loginHeader(token,carry) : {})}
    }, res=>finish({status:res.statusCode}));
    const timer = setTimeout(()=>finish({status:null, problem:'timeout'}), timeout);
    req.on('error', error=>finish({status:null, problem:error.code==='ECONNREFUSED' ? 'offline' : 'closed'}));
    req.end();
  });
}
