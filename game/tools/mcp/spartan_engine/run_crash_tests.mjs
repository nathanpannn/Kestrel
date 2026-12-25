import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {fileURLToPath} from 'node:url';
import {engine_root} from './project_paths.mjs';
const bridge=new StdioClientTransport({
  command:process.execPath,args:[fileURLToPath(new URL('server.mjs',import.meta.url))],
  cwd:engine_root,env:{...process.env,SPARTAN_START_WORLD:'worlds/kestrel.world'},stderr:'inherit'
});
const client=new Client({name:'kestrel-validation',version:'1.0.0'});
try {
  await client.connect(bridge);
  const result=await client.callTool({name:'vehicle_crash_test',arguments:{}},undefined,{timeout:360000});
  const data=result.structuredContent ?? JSON.parse(result.content[0].text);
  console.log(JSON.stringify(data,null,2));
  if(result.isError || !data.ok || data.failed!==0) process.exitCode=1;
} finally {
  await client.close();
}
