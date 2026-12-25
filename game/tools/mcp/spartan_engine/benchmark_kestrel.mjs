import { find_free_port, spawn_engine, wait_for_bridge } from './headless.mjs';
import { EngineClient } from './engine_client.mjs';
import { engine_root } from './project_paths.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
const size=process.argv.find(x=>/^\d+x\d+$/.test(x))??'2560x1600';
const host='127.0.0.1', port=await find_free_port(host,48810);
const child=spawn_engine(path.join(engine_root,'spartan_d3d12_development.exe'),engine_root,[
  '--headless','--headless-size='+size,'--mcp-control','--mcp-port='+port,'--no-steam','--proving-ground','-game','--world','worlds/kestrel.world']);
const client=new EngineClient({host,port,timeout_ms:30000});
const call=(op,args={})=>client.command(op,args,op==='screenshot_take'?90000:30000);
const quality={resolution_scale:1,rt_half_res:-1,ssao_half_res:-1,ray_traced_local_shadows:1,ray_traced_gi:1};
const profiles = process.argv.includes('--sweep') ? [
  ['original',quality],
  ['two-thirds', {resolution_scale:.67,rt_half_res:1,ssao_half_res:1}],
  ['half', {resolution_scale:.5}],
  ['direct', {ray_traced_gi:0,ray_traced_local_shadows:0}],
  ['sun', {ray_traced_reflections:0}],
  ['raster', {ray_traced_sun_shadows:0}],
] : process.argv.includes('--quality') ? [['quality',quality]] : [['performance',{}]];
try{
  let s=await wait_for_bridge(host,port,child,120000);
  if(!s.ok) throw Error(JSON.stringify(s));
  const deadline=Date.now()+180000;
  while(!(s.ready && s.mode==='playing') && Date.now()<deadline){
    await wait(1000);
    s=await call('engine_status');
    console.log(s.mode,s.world_io,s.ready,s.error??'');
    if(child.exitCode!==null) break;
  }
  if(!s.ready || s.mode!=='playing') throw Error(JSON.stringify(s).slice(0,700));
  for(const [label,settings] of profiles){
    for(const [key,v] of Object.entries(settings)){
      const r=await call('cvar_set',{name:'r.'+key,value:String(v)});
      if(!r.ok) throw Error(key+': '+r.error);
    }
    let ready=0;
    for(let i=0;i<180 && ready<4;i++){
      await wait(700);
      const stats=await call('engine_status');
      if(!stats.ok) throw Error(JSON.stringify(stats));
      ready=(stats.shaders_compiling+stats.pipelines_compiling===0)?ready+1:0;
    }
    if(ready<4) throw Error('Renderer warm-up timed out');
    const moving=process.argv.includes('--drive');
    if(moving) {
      const r=await call('input_inject',{keys:['W'],duration:8});
      if(!r.ok)throw Error(r.error);
    }
    const sample=async()=>{
      const t=performance.now(), status=await call('engine_status');
      return {frame:status.frame_number,ms:(t+performance.now())*.5};
    };
    const rate=(a,b)=>Math.round(10000*(b.frame-a.frame)/(b.ms-a.ms))/10;
    const windows=[];
    const start=await sample();
    let last=start;
    for(let i=0;i<(moving?7:3);i++){
      await wait(1000);
      const now=await sample();
      windows.push(rate(last,now));
      last=now;
    }
    const p=await call('profiler_snapshot',{history:4,detail_limit:40});
    const v=await call('vehicle_get');
    await fs.writeFile(path.join(engine_root,'build','profile-'+label+'.json'),JSON.stringify(p,null,2));
    console.log(JSON.stringify({label,size,fps:rate(start,last),windows,kmh:v.speed_kmh,frameGeneration:p.frame_generation,cpu:p.cpu_ms,gpu:p.gpu_ms,render:p.render,error:p.error}));
    if(moving){
      if(!(Math.abs(v.speed_kmh)>20))throw Error('Driving benchmark failed to accelerate');
      await call('input_inject',{release:true});
      await call('input_inject',{keys:['R'],duration:.18});
      await wait(600);
    }
  }
}finally{
  if (child.exitCode===null && !child.spawn_error){
    await call('engine_quit').catch(()=>{});
    if(!await Promise.race([child.exited.then(()=>true),wait(120000,false,{ref:false})])) child.kill();
  }
  client.close();
}
