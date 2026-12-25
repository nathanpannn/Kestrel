import { find_free_port, spawn_engine, wait_for_bridge } from './headless.mjs';
import { EngineClient } from './engine_client.mjs';
import { engine_root } from './project_paths.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
const host='127.0.0.1', port=await find_free_port(host,48810);
const child=spawn_engine(path.join(engine_root,'spartan_d3d12.exe'),engine_root,[
  '--headless','--kestrel-menu','--headless-size=1920x1080','--mcp-control','--mcp-port='+port,'--no-steam','--proving-ground','-game','--world','worlds/kestrel.world']);
const client=new EngineClient({host,port,timeout_ms:30000});
const call=(op,args={})=>client.command(op,args,op==='screenshot_take'?90000:30000);
const preset=process.argv.includes('--quality')?'quality':'performance';
const name='visual_'+preset+'_'+Date.now();
const metadata={preset,build:process.env.KESTREL_BUILD,driver:process.env.KESTREL_DRIVER,
 gpu:process.env.KESTREL_GPU,output:[1920,1080],captures:[]};
const capture=async(label)=>{
  const profile=await call('profiler_snapshot');
  const car=await call('vehicle_get');
  const settings={};
  for(const name of ['resolution_scale','rt_half_res','ssao_half_res','ray_traced_reflections',
    'ray_traced_local_shadows','ray_traced_gi','motion_blur','bloom','antialiasing_upsampling','grade.exposure']){
    const value=await call('cvar_get',{name:'r.'+name});
    settings[name]=value.value??null;
  }
  metadata.captures.push({label,settings,car,profile});
  await fs.writeFile(path.join(engine_root,name+'.json'),JSON.stringify(metadata,null,2));
  const r=await call('screenshot_take',{path:name+'_'+label+'.png'});
  console.log('view',r.path??r.error);
  if (!r.ok) throw Error(String(r.error));
  for(let i=0;i<210;i++){
    await wait(1000);
    if ((await fs.stat(r.path).catch(()=>null))?.size>0) return;
    if(child.exitCode!==null) throw Error('Engine exited during capture');
    if(i%15===14) console.log('Waiting for frame',i+1);
  }
  throw Error('Frame capture timed out');
};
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
  const state=await call('vehicle_list');
  console.log(JSON.stringify(state).slice(0,1200));
  if (!state.ok || !JSON.stringify(state).includes('"occupied":true')) throw Error('No occupied vehicle');
  let ready=0;
  for(let i=0;i<200 && ready<4;i++){
    await wait(1100);
    const stats=await call('engine_status');
    if(i%5===0) console.log('compiling',stats.shaders_compiling,stats.pipelines_compiling);
    if(!stats.ok) throw Error(JSON.stringify(stats));
    ready=(stats.shaders_compiling+stats.pipelines_compiling===0)?ready+1:0;
  }
  if(ready<4) throw Error('Renderer warm-up timed out');
  await capture('menu140');
  const press=async(keys,duration=.12,ms=720)=>{
    const result=await call('input_inject',{keys,duration});
    if(!result.ok)throw Error(result.error); await wait(ms);
  };

  const set=async(name,value)=>{const r=await call('cvar_set',{name,value:String(value)});if(!r.ok)throw Error(JSON.stringify(r));await wait(320)};
  const stats=async tag=>{const v=await call('profiler_snapshot');console.log('prof',tag,JSON.stringify(v).slice(0,430))};
  const courses=['alpine','mesa','harbour','verde','sakura','marina','quay','cape','ember'];
  let selected=0;
  const choose=async(id)=>{
    const idx=courses.indexOf(id);
    if(idx<0)throw Error('Unknown course '+id);
    const count=courses.length;
    const dir=(idx-selected+count)%count<=count/2?1:-1;
    while(selected!==idx){
      await press([dir>0?'S':'W'],.12,460);
      selected=(selected+count+dir)%count;
    }
  };
  const enter=async()=>{
    await press(['Enter'],.15,2400);
    for(let i=0;i<90;i++){
      const s=await call('engine_status');
      if(s.ready&&s.mode==='playing'&&!s.shaders_compiling&&!s.pipelines_compiling){
        const file=selected===0?'kestrel.world':'kestrel_'+courses[selected]+'.world';
        if(path.basename(s.world_path)!==file)throw Error('Expected '+file+', loaded '+s.world_path);
        console.log('World ready',file);break;
      }
      if(i===89)throw Error('Course load timeout');
      await wait(500)
    }
    await wait(2000);
    const scale=await call('cvar_get',{name:'r.resolution_scale'});
    if(!scale.ok)throw Error('Missing internal resolution');
    if((Number(scale.value)>=.99)!==(preset==='quality'))await press(['F5'],.15,2500);
    const actual=await call('cvar_get',{name:'r.resolution_scale'});
    if(!actual.ok || !Number.isFinite(Number(actual.value)) ||
       Math.abs(Number(actual.value)-(preset==='quality'?1:.67))>.01)throw Error('Unexpected resolution scale');
  };
  if(process.argv.includes('--marina')){
    // Isolate the night venue, with the same Vela R and three identical starts.
    await choose('marina');await press(['A']);await press(['A'],.12,1150);
    await enter();await wait(3000);
    for(let attempt=0;attempt<3;attempt++){
      await press(['R'],.12,850);
      await press(['W'],5,700);
      const fps=[];
      for(let n=0;n<12;n++){
        const p=await call('profiler_snapshot');
        if(!(p.fps>0))throw Error('Profiler unavailable');
        fps.push(p.fps);await wait(268);
      }
      const v=await call('vehicle_get');
      console.log('samples',attempt,v.speed_kmh,JSON.stringify(fps));
      if(!v.ok||v.speed_kmh<9)throw Error(v.error||'No acceleration');
      if(attempt===2)await capture('marinaRepeat');
      await wait(1400);
    }
  }else if(process.argv.includes('--ab')){
    for(const id of ['marina','harbour']){
      await choose(id);
      await enter();await stats(id);
      await press(['Z']);await press(['F6']);
      const opts=['r.motion_blur','r.bloom','r.ray_traced_reflections','r.antialiasing_upsampling'];
      for(let i=0;i<opts.length;i++){
        const n=opts[i];const info=await call('cvar_get',{name:n});console.log(n,JSON.stringify(info).slice(0,350));
        if(!info.ok||info.value==null)throw Error('Missing setting '+n);
        for(const variant of (i===0?['base','motion']:['no'+['motion','bloom','RT','temporal'][i]])){
          await press(['R'],.15,520);
          if(variant!=='base')await set(n,[1,0,0,1][i]);
          await wait(580);await capture(id+variant+'static');
          await press(['W'],2.3,1850);await capture(id+variant+'moving');
          await wait(500);
          if(variant!=='base')await set(n,info.value);
        }
      }
      await press(['F6']);await press(['Z']);
      if(id==='marina')await press(['F2']);
    }
  }else if(process.argv.includes('--laps')||process.argv.includes('--new-courses')){
    const recent=process.argv.includes('--new-courses');
    if(!recent){
      await press(['L']);await capture('reference140');await press(['L']);
      await press(['F6']);await capture('hero140');await press(['F6']);
    }
    const list=recent?['cape','ember']:courses;
    for(const id of list){
      if(id!==list[0])await press(['F2'],.12,1000);
      await choose(id);
      if(recent)await capture('menu-'+id);
      if(id==='marina'){await press(['A'],.12,1060);await press(['A'],.12,1060)}
      if(id==='quay'||(!recent&&id==='cape'))await press(['D'],.12,1060);
      await enter();
      await capture('grid-'+id);
      const values=[];
      await press(['W'],5,700);
      for(let n=0;n<10;n++){
        const p=await call('profiler_snapshot');values.push(p.fps);await wait(269);
      }
      const v=await call('vehicle_get');
      if(!v.ok || !(v.speed_kmh >= 9) || !values.every(fps=>fps>0))
        throw Error('Missing acceleration or profiler data on '+id);
      console.log('samples',id,v.speed_kmh,JSON.stringify(values));
      await capture('drive'+id);
      await wait(1100)
    }
  }else{
    await press(['L']); await capture('reference140');
    await press(['Q']);await press(['F6']);await capture('side140');await press(['F6']);
    await press(['A'],.12,1150);await press(['Q']);await capture('swift140');
    await press(['Tab']);await capture('setup140');await press(['Tab']);
    await enter();await stats('alpine');
    await press(['W'],4.2,3150);await capture('power140');
    const v=await call('vehicle_get');console.log('move',v.speed_kmh,v.position);
    if(!v.ok||v.speed_kmh<9)throw Error(v.error||'No acceleration');
    await press(['Q']);await press(['W','D','Space'],.92,470);await capture('high140');
    await wait(500);await press(['F2'],.13,1500);await capture('return140');
  }
  console.log('Windows driving OK');
} finally {
  if(child.exitCode===null&&!child.spawn_error){await call('engine_quit').catch(()=>{});if(!await Promise.race([child.exited.then(()=>true),wait(80000,false,{ref:false})]))child.kill()}
  client.close();
}
