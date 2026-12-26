// Finds login libraries in the files that list a project's packages, and compares their versions with our tests.
// Pure functions, used by the page and by the command line. Nothing here reads a file or the network.
import { help } from './library-help.mjs';

// Package names for each library in research/libraries. "part" picks the version when the test names two packages.
const known = [
  ['npm','jose','jose'], ['npm','jwks-rsa','jsonwebtoken with jwks-rsa',1], ['npm','express-oauth2-jwt-bearer','express-oauth2-jwt-bearer'], ['npm','get-jwks','fast-jwt with get-jwks',1],
  ['npm','aws-jwt-verify','aws-jwt-verify'], ['npm','node-jose','node-jose'],
  ['pypi','pyjwt','PyJWT'], ['pypi','python-jose','python-jose'], ['pypi','authlib','Authlib, its authlib.jose module'], ['pypi','joserfc','joserfc'], ['pypi','jwcrypto','jwcrypto'],
  ['go','github.com/go-jose/go-jose/v4','go-jose'], ['go','github.com/coreos/go-oidc/v3','go-oidc'], ['go','github.com/micahparks/keyfunc/v3','golang-jwt with keyfunc',1],
  ['go','github.com/lestrrat-go/jwx/v2','jwx'], ['go','github.com/lestrrat-go/jwx/v3','jwx'], ['go','github.com/auth0/go-jwt-middleware/v2','Auth0 go-jwt-middleware'], ['go','github.com/auth0/go-jwt-middleware/v3','Auth0 go-jwt-middleware'],
  ['maven','com.nimbusds:nimbus-jose-jwt','Nimbus JOSE+JWT'], ['maven','org.springframework.security:spring-security-oauth2-jose','Spring Security'], ['maven','org.bitbucket.b_c:jose4j','jose4j'],
  ['maven','com.auth0:jwks-rsa','Auth0 java-jwt with jwks-rsa',1], ['maven','io.jsonwebtoken:jjwt-api','JJWT'],
  ['gem','jwt','ruby-jwt'], ['gem','json-jwt','json-jwt'], ['composer','firebase/php-jwt','Firebase PHP-JWT'], ['composer','web-token/jwt-library','web-token JWT'],
  ['nuget','microsoft.identitymodel.jsonwebtokens','Microsoft IdentityModel'], ['cargo','jsonwebtoken','jsonwebtoken']
];
// These two leave reading the key list to another module. With at least this version of it, the older ones worked too.
const helpers = {'go-oidc':['github.com/go-jose/go-jose/v4','4.1.8'], 'golang-jwt with keyfunc':['github.com/micahparks/jwkset','0.11.0']};
const wanted = new Map(known.map(([system,name,library,part=0])=>[system+' '+name,{library,part}]));

const all = (text, pattern) => [...text.matchAll(pattern)];
const pin = value => /^\s*=*\s*v?(\d[\w.+-]*)\s*$/.exec(value ?? '')?.[1] ?? null;
// In package.json, 2.2.0 is one version, but 2.2 and ^2.2.0 are ranges.
const exactNpm = value => /^\s*=?\s*v?(\d+\.\d+\.\d+(?:[-+][\w.+-]+)?)\s*$/.exec(value ?? '')?.[1] ?? null;
const pypi = name => name.toLowerCase().replace(/[-_.]+/g,'-');
// [[package]] blocks in Cargo.lock, poetry.lock, uv.lock and pdm.lock.
const blocks = system => text => text.split(/^\[\[package\]\]\s*$/m).slice(1).map(block=>{
  const [, name] = /^name = "([^"]+)"/m.exec(block) ?? [], [, version] = /^version = "([^"]+)"/m.exec(block) ?? [];
  return name && [system, system==='pypi' ? pypi(name) : name, version ?? null];
}).filter(Boolean);

function npmEntry(name, spec) {
  const alias = typeof spec==='string' && /^npm:((?:@[^/]+\/)?[^@]+)(?:@(.+))?$/.exec(spec);
  return alias ? ['npm',alias[1],exactNpm(alias[2])] : ['npm',name,typeof spec==='string' ? exactNpm(spec) : null];
}
function npmLock(text) {
  const {packages, dependencies} = JSON.parse(text), out = [];
  if (packages) for (const [path,{name,version}] of Object.entries(packages)) { if (path.includes('node_modules/')) out.push(npmEntry(name ?? path.split('node_modules/').at(-1),version)); }
  else (function walk(list) { for (const [name,item] of Object.entries(list ?? {})) { out.push(npmEntry(name,item.version)); walk(item.dependencies); } })(dependencies);
  return out;
}
function goMod(text) {
  const plain = text.replace(/\/\/.*$/gm,'');
  const replacements = new Map();
  for (const [,name,version,target,pin] of all(plain,/^[ \t]*(?:replace[ \t]+)?(\S+)(?:[ \t]+v(\S+))?[ \t]+=>[ \t]+(\S+)(?:[ \t]+v(\S+))?[ \t]*$/gm)) {
    // A local path or a fork supplies no version evidence for the original library.
    replacements.set(name+'@'+(version ?? ''),target===name ? pin ?? null : null);
  }
  return all(plain,/^\s*(?:require\s+)?([\w.-]+\.[\w.-]+\/\S+)\s+v(\d\S*)\s*$/gm).map(([,name,version])=>{
    const key = [name+'@'+version,name+'@'].find(id=>replacements.has(id));
    return ['go',name.toLowerCase(),key ? replacements.get(key) : version];
  });
}
function yarn(text) {
  return text.split(/\n(?=\S)/).flatMap(block=>{
    const [, name] = /^"?(@?[^@"\s]+)@/.exec(block) ?? [], [, version] = /^\s+version:? "?([^"\s]+)"?/m.exec(block) ?? [];
    return name && version ? [['npm',name,version]] : [];
  });
}
function maven(text) {
  const plain = text.replace(/<!--[\s\S]*?-->/g,''), get = (block,tag) => new RegExp('<'+tag+'>\\s*([^<]+?)\\s*</'+tag+'>').exec(block)?.[1];
  return all(plain,/<dependency>([\s\S]*?)<\/dependency>/g).map(([,block])=>{
    const version = get(block,'version')?.replace(/^\$\{(.+)\}$/,(_,name)=>get(plain,name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')) ?? '');
    return ['maven',get(block,'groupId')+':'+get(block,'artifactId'),pin(version)];
  });
}
function nuget(text) {
  return all(text,/<Package(?:Reference|Version)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Package(?:Reference|Version)>)/gi).map(([,head,body=''])=>{
    const read = name => new RegExp('\\b'+name+'\\s*=\\s*"([^"]+)"','i').exec(head)?.[1];
    return ['nuget',(read('Include') ?? '').toLowerCase(),pin(read('Version') ?? /<Version>([^<]+)</i.exec(body)?.[1])];
  });
}

// Lock files come first in each group: they give the exact version, and the others are only read without them.
const readers = [
  ['npm',/^(package-lock|npm-shrinkwrap)\.json$/,npmLock], ['npm',/^yarn\.lock$/,yarn],
  ['npm',/^pnpm-lock\.yaml$/,text=>all(text,/^\s+['"]?\/?(@?[\w.-]+(?:\/[\w.-]+)?)[@/](\d[^:('"\s]*)[^:\n]*:\s*$/gm).map(([,name,version])=>['npm',name,version])],
  ['npm',/^bun\.lock$/,text=>all(text,/\[\s*"(@?[^@"]+)@(\d[^"]*)"/g).map(([,name,version])=>['npm',name,version])],
  ['npm',/^package\.json$/,text=>{ const {dependencies,devDependencies} = JSON.parse(text); return Object.entries({...devDependencies,...dependencies}).map(([name,version])=>npmEntry(name,version)); },true],
  ['pypi',/^(poetry|uv|pdm)\.lock$/,blocks('pypi')],
  ['pypi',/^Pipfile\.lock$/,text=>{ const {default:main,develop} = JSON.parse(text); return Object.entries({...develop,...main}).map(([name,{version}])=>['pypi',pypi(name),pin(version)]); }],
  ['pypi',/^[\w.-]*requirements[\w.-]*\.(txt|in)$/,text=>all(text,/^[ \t]*([A-Za-z0-9][\w.-]*)[ \t]*(?:\[[^\]]*\])?[ \t]*([^#;\n\\]*)/gm).map(([,name,version])=>['pypi',pypi(name),/^===?/.test(version.trim()) ? pin(version.replace(/--hash.*/,'')) : null])],
  ['pypi',/^pyproject\.toml$/,text=>known.filter(([system,name])=>system==='pypi' && new RegExp('^\\s*["\']?'+name.replace('-','[-_.]')+'["\']?\\s*(\\[|[=<>~!,"\']|$)','im').test(text)).map(([,name])=>['pypi',name,null]),true],
  ['go',/^go\.mod$/,goMod],
  ['maven',/^gradle\.lockfile$/,text=>all(text,/^([^#:=\s]+:[^:=\s]+):([^:=\s]+)=/gm).map(([,name,version])=>['maven',name,version])],
  ['maven',/^pom\.xml$/,maven],
  ['maven',/^build\.gradle(\.kts)?$/,text=>all(text,/["']([\w.-]+:[\w.-]+)(?::([^"':@]+))?["']/g).map(([,name,version])=>['maven',name,pin(version)]),true],
  ['gem',/^Gemfile\.lock$/,text=>all(text,/^ {4}([\w.-]+) \(([^)\s]+)\)$/gm).map(([,name,version])=>['gem',name,version])],
  ['composer',/^composer\.lock$/,text=>{ const {packages=[],'packages-dev':dev=[]} = JSON.parse(text); return [...packages,...dev].map(({name,version})=>['composer',name.toLowerCase(),pin(version)]); }],
  ['nuget',/^packages\.lock\.json$/,text=>Object.values(JSON.parse(text).dependencies ?? {}).flatMap(list=>Object.entries(list).map(([name,{resolved}])=>['nuget',name.toLowerCase(),resolved ?? null]))],
  ['nuget',/(\.csproj|\.fsproj|\.vbproj|^Directory\.Packages\.props)$/,nuget],
  ['cargo',/^Cargo\.lock$/,blocks('cargo')]
];
const readerOf = name => readers.find(([,pattern])=>pattern.test(name));
export const canRead = name => Boolean(readerOf(name));

// 1.10 is newer than 1.9, and a test release such as 3.0.0-rc1 is older than 3.0.0.
export function compare(a, b) {
  const split = version => { const [main,...rest] = version.replace(/\+.*$/,'').split(/-|(?<=\d)\.?(?=[a-z])/i); return [main.split('.').map(Number),rest.join('-')]; };
  const [[x,p],[y,q]] = [split(a),split(b)];
  for (let i=0;i<Math.max(x.length,y.length);i++) if ((x[i] ?? 0)!==(y[i] ?? 0)) return (x[i] ?? 0)-(y[i] ?? 0);
  return p===q ? 0 : !p ? 1 : !q ? -1 : p<q ? -1 : 1;
}

// Every version we tested, oldest first.
function tested(library, part, {results}, {libraries}) {
  const row = results.find(({name})=>name===library), found = new Map();
  for (const side of [row.twoYearsOld,row.now]) found.set(side.version.split(' with ')[part],side.result);
  for (const {version,result} of libraries[library] ?? []) if (/^(KEEPS_WORKING|LOCKS_OUT|DEPENDS_ON_ORDER)$/.test(result)) found.set(version,result);
  return [...found].sort(([a],[b])=>compare(a,b));
}

// tested is true if we ran exactly this version. Otherwise it lies between two tested versions that gave the same answer.
export function judge(library, part, version, tests, releases) {
  const list = tested(library,part,tests,releases);
  // A fix in the same major version is the smaller step. Some libraries have one in each.
  const fixIn = some => { const at = some.findLastIndex(([,result])=>result!=='KEEPS_WORKING')+1; return at && at<some.length ? some[at][0] : null; };
  // Before 1.0, a new minor version may change as much as a new major version.
  const major = value => /^0\.\d+|^\d+/.exec(value)?.[0], fix = (version && fixIn(list.filter(([other])=>major(other)===major(version)))) ?? fixIn(list);
  const regressed = fix && list.some(([v,result])=>compare(v,fix)>0 && result!=='KEEPS_WORKING');
  const update = fix ? 'Update it to '+fix+(regressed ? '. Check other releases separately.' : ' or newer.') : help[library] ?? '';
  if (!version) return {result:'UNKNOWN', tested:false, reason:'No exact version in this file.', next:'Look up the installed version, or run the check on your app.'};
  const exact = list.find(([other])=>compare(other,version)===0);
  const below = list.findLast(([other])=>compare(other,version)<0), above = list.find(([other])=>compare(other,version)>0);
  // In all libraries we tested, a fix held within its major version. A new major version can bring the fault back.
  const newer = below && !above && below[1]==='KEEPS_WORKING' && major(below[0])===major(version);
  const result = exact ? exact[1] : newer || (below && above && below[1]===above[1]) ? below[1] : 'UNKNOWN';
  const reason = {KEEPS_WORKING:'Skips the new key.', LOCKS_OUT:'Refuses every login when the new key joins the list.', DEPENDS_ON_ORDER:'Refuses every login if the new key comes first in the list.',
    UNKNOWN:!below ? 'Older than the versions we tested.' : !above ? 'Newer than the versions we tested.' : 'Between a version that broke and one that worked.'}[result];
  // Never send anyone back to an older version.
  const ahead = fix && compare(fix,version)>0;
  const next = result==='KEEPS_WORKING' ? '' : result!=='UNKNOWN' ? update : !ahead ? 'Run the check on your app.' : regressed ? 'Update it to '+fix+', or run the check on your app.' : 'Update it to '+fix+' or newer, or run the check on your app.';
  return {result, tested:Boolean(exact), reason, next};
}

// files: [{path, text}]. Paths use / and are only shown, never opened.
export function scan(files, tests, releases) {
  const found = new Map(), read = [], unreadable = [];
  const place = path => path.slice(0,path.lastIndexOf('/')+1);
  const inputs = files.map(({path,text})=>({path,text,reader:readerOf(path.slice(place(path).length))})).filter(({reader})=>reader);
  const locked = new Set();
  inputs.sort((a,b)=>Number(Boolean(a.reader[3]))-Number(Boolean(b.reader[3])));
  for (const {path,text,reader:[system,,parse,loose]} of inputs) {
    const group = system+' '+place(path);
    if (loose && locked.has(group)) continue;
    let packages;
    try {
      packages = parse(text).map(([kind,name,v])=>[kind,name,typeof v==='string' && v.length<=128 && /^\d[\w.+-]*$/.test(v) ? v : null]);
    } catch { unreadable.push(path); continue; }
    if (!loose && packages.length) locked.add(group);
    read.push(path);
    for (const [kind,name,version] of packages) {
      const entry = wanted.get(kind+' '+name);
      if (!entry) continue;
      const row = {file:path, package:name, version, library:entry.library, ...judge(entry.library,entry.part,version,tests,releases)};
      const [module,enough] = helpers[entry.library] ?? [], beside = packages.find(([,other])=>other===module)?.[2];
      if (row.result!=='KEEPS_WORKING' && beside && compare(beside,enough)>=0) Object.assign(row,{result:'KEEPS_WORKING', tested:null, reason:'Skips the new key, because '+module.split('/').slice(1,3).join('/')+' '+beside+' reads the list for it.', next:''});
      found.set([path,name,version].join('\n'),row);
    }
  }
  const order = ['LOCKS_OUT','DEPENDS_ON_ORDER','UNKNOWN','KEEPS_WORKING'];
  return {read, unreadable, found:[...found.values()].sort((a,b)=>order.indexOf(a.result)-order.indexOf(b.result) || (a.file<b.file ? -1 : a.file>b.file ? 1 : 0))};
}
