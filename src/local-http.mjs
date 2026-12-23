// Shared by the two local servers. Only pages opened from the printed address may use them.
export const bodyLimit = 32768;
const policy = "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'";

export function protect(res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',policy);
}
export function sameOrigin(req, host) {
  return req.headers.host===host && (!req.headers.origin || req.headers.origin==='http://'+host);
}
export async function readJson(request) {
  const chunks=[];
  let size=0;
  for await(const chunk of request) {
    size+=chunk.length;
    if(size>bodyLimit) throw new RangeError('body');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
