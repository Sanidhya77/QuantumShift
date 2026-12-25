// What to do about each library, in plain words. Every version and setting named here was tested, see research/libraries.
// What we also tested, for the libraries whose newest version still fails.
export const help = {
  'node-jose': 'Move to jose, which kept working. The last release of node-jose is from February 2023.',
  'python-jose': 'Put the new key last in your key list, or pick the key by its name before you check the login. PyJWT and joserfc kept working in both orders.',
  'Authlib, its authlib.jose module': 'Move to joserfc, which kept working. Authlib says that authlib.jose is deprecated and names joserfc as its replacement.',
  jwx: 'Call jwk.Configure(jwk.WithStrictKeySetParsing(false)). With that setting, version 3.5.2 kept working in our test.'
};

export function advice({ name, now, twoYearsOld }) {
  if (now.result !== 'KEEPS_WORKING') return help[name];
  if (twoYearsOld.result !== 'KEEPS_WORKING') return 'Update it. Version ' + now.version + ' kept working in our test.';
  return 'Nothing for this step. Your own settings can still cause trouble, so run the check on your app.';
}
