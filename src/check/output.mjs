// The last lines that an app printed, for when it does not start. Anything that looks like a login or a key is hidden.
import { stripVTControlCharacters } from 'node:util';
import { looksPrivate } from './decide.mjs';

const hidden = '[hidden]', keep = 65536;

// values are settings that the person gave, such as a database password. They are hidden wherever they appear.
export function clean(text, values=[]) {
  let safe = stripVTControlCharacters(text).replace(/[^\P{C}\n\t]/gu,'');
  // The longest first, because one value can be the start of another.
  for (const value of [...values].sort((a,b)=>b.length-a.length)) safe = safe.replaceAll(value,hidden);
  return safe
    // The start of a key can be missing when only the last part of the output was kept.
    .replace(/-----BEGIN[^]*?(?:-----END.*|$)/g,hidden).replace(/^[^]*-----END.*/,hidden)
    .replace(/\b((?:set-)?cookie|authorization)(["']?\s*[:=]).*/gi,'$1$2 '+hidden)
    .replace(/((?:passw(?:or)?d|passphrase|secret|token|credential|api[-_]?key|private[-_]?key)\w*["']?\s*[:=]\s*)("[^"\n]*"|'[^'\n]*'|[^\s,;}]+)/gi,'$1'+hidden)
    .replace(/:\/\/[^\s/@]+@/g,'://'+hidden+'@')
    .replace(/\beyJ[\w-]*(?:\.[\w-]*)*/g,hidden)
    .replace(/[\w+=-]{24,}/g,word=>looksPrivate(word) ? hidden : word);
}

export function recorder(values) {
  let text = '', cut = false;
  return {
    listen(stream) {
      stream.setEncoding('utf8');
      stream.on('data',part=>{ text += part; if (text.length>keep) { text = text.slice(-keep); cut = true; } });
      stream.on('error',()=>{});
      // An app that runs on in the background must not keep QuantumShift open.
      stream.unref?.();
    },
    // Half a line could hold half a login that no longer looks like one.
    last(lines=20) { return clean(cut ? text.slice(text.indexOf('\n')+1) : text,values).trimEnd().split('\n').slice(-lines).map(line=>line.slice(0,300)).join('\n').trim(); }
  };
}
