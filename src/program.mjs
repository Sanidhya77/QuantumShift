// How this copy was started, for the commands we print. npx puts it in a node_modules folder.
export const startedBy = url => /\/node_modules\/quantumshift\//.test(url) ? 'npx github:Sanidhya77/QuantumShift' : 'node cli.mjs';
export const program = startedBy(import.meta.url);
