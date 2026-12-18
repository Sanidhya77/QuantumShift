import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { audit, inspect, targets, basePath } from './engine.mjs';

const server = new McpServer({name:'quantumshift',version:'0.1.0'});
const inputSchema = {target:z.enum(targets)};
const annotations = {readOnlyHint:true, destructiveHint:false, openWorldHint:false};
const result = data => ({content:[{type:'text',text:JSON.stringify(data)}]});
server.registerTool('inspect_demo_policy',{
  description:'Inspect the local campus JWT policy and return source locations. No tests or changes.',
  inputSchema, annotations
},async ({target})=>result(inspect(await readFile(basePath,'utf8'),target)));
server.registerTool('audit_demo_migration',{
  description:'Run the requested target on synthetic credentials with a loopback HTTP check. Return measured decisions and a preview patch. No file writes, external endpoints or deployment.',
  inputSchema, annotations
},async ({target})=>result(await audit(target)));
await server.connect(new StdioServerTransport());
