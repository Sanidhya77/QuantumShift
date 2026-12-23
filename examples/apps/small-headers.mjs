// Understands both keys, but its server allows only 3,000 bytes of headers.
import { start as both } from './both.mjs';
import { main } from './serve.mjs';

export const start = options => both({...options, maxHeaderSize:3000});
if (import.meta.main) await main('Sample app with a small header limit',start);
