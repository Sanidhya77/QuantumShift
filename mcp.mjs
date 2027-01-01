import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { audit, inspect, targets, basePath } from './engine.mjs';
import { readData } from './src/contract.mjs';
import { verify, mismatches } from './src/review.mjs';
import { suggest } from './src/suggest.mjs';
import { migrationBrief } from './src/brief.mjs';

const server = new McpServer({name:'quantumshift',version:'0.2.0'});
const inputSchema = {target:z.enum(targets)};
const annotations = {readOnlyHint:true, destructiveHint:false, openWorldHint:false};
const result = data => ({content:[{type:'text',text:JSON.stringify(data)}]});
server.registerTool('inspect_demo_policy',{
  description:'Inspect the local campus JWT policy and return source locations. No tests or changes.',
  inputSchema, annotations
},async ({target})=>result(inspect(await readFile(basePath,'utf8'),target)));
server.registerTool('audit_demo_migration',{
  description:'Run the synthetic campus audit or the bundled ML-DSA-44 rollback comparison. No file writes, external endpoints or deployment.',
  inputSchema:{...inputSchema,scenario:z.enum(['campus','rollback']).optional()}, annotations
},async ({target,scenario})=>{
  if (scenario !== 'rollback') return result(await audit(target));
  if (target !== 'ML-DSA-44') throw Error('The rollback fixture supports ML-DSA-44 only.');
  const owner = await readData(new URL('./examples/campus.json',import.meta.url));
  const plan = await readData(new URL('./examples/rollback.json',import.meta.url));
  const original = await verify(owner,plan);
  const advice=await suggest(original);
  const {candidate,...explanation}=advice;
  function compact(review) {
    const {rows,...summary} = review;
    return {...summary, fresh:rows[0], firstMismatch:mismatches(review)[0]};
  }
  return result({original:compact(original), ...explanation, brief:migrationBrief(original,advice),
    candidate:candidate && compact(candidate), scope:'Reference adapter, synthetic sessions and controlled key delivery. Preview only.'});
});
await server.connect(new StdioServerTransport());
