import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import {engine_root} from './project_paths.mjs';

const run = promisify(execFile);
export async function crashTests() {
  const dir=path.join(engine_root,'build');
  await fs.mkdir(dir,{recursive:true});
  const out=await fs.mkdtemp(path.join(dir,'impact-'));
  const opts={cwd:engine_root,windowsHide:true,timeout:240000,maxBuffer:4*1024*1024,
    env:{...process.env,PATHEXT:process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD'}};
  const args=['-NoProfile','-File',path.join(engine_root,'tools/car_validation/build.ps1'),'-OutputDirectory',out];
  await run('pwsh.exe',args,opts);
  const report=path.join(out,'damage_report.json');
  try {
    await run(path.join(out,'car_validation.exe'),['resources/kestrel/cars',out,'200','20','kestrel','--proving'],opts);
  } catch(err) {
    if(err.code!==1) throw err;
    if(!(await fs.stat(report).catch(()=>null))) throw err;
  }
  const data=JSON.parse(await fs.readFile(report,'utf8'));
  const ok=data.failed===0 && data.first_divergent_step===-1 && data.impacts.length===3;
  return {ok,report,...data,...(ok?{}:{error:'Proving ground regression failure'})};
}
