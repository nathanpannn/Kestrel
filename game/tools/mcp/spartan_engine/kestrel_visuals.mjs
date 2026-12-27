import { find_free_port, spawn_engine, wait_for_bridge } from './headless.mjs';
import { EngineClient } from './engine_client.mjs';
import { engine_root } from './project_paths.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
const arg=(key,defaultValue)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]??defaultValue;
const size=arg('size','1920x1080');
if(!['1920x1080','2560x1440','3840x2160'].includes(size)) throw Error('Unsupported output size');
const smoke=process.argv.includes('--drive-check');
const trace=!smoke&&process.argv.includes('--trace');
const full=process.argv.includes('--full-lap');
// Keep engine arguments explicit. These probes only run in the developer
// checkout and do not change a saved profile or a packaged player's replay.
const experiments=['--kestrel-base1440','--kestrel-half-input','--kestrel-60','--kestrel-water-low','--kestrel-terrain-low','--kestrel-simple','--kestrel-full-grass',
  '--kestrel-base1080','--kestrel-base-native','--kestrel-input75','--kestrel-input100',
  '--kestrel-cold-rain','--kestrel-full-lens-buffer',
  '--kestrel-static-crowns','--kestrel-adaptive','--kestrel-rain-field','--kestrel-spray-budget',
  '--kestrel-weather-memory','--kestrel-history-guard','--kestrel-marina-probe',
  '--kestrel-fresh-grid','--kestrel-stock-workers','--kestrel-full-rain','--kestrel-half-rain',
  '--kestrel-no-spray','--kestrel-no-bloom','--kestrel-no-lens','--kestrel-no-reflections',
  '--kestrel-rain','--kestrel-approach','--kestrel-fast','--kestrel-slow'];
const flags=[...experiments.filter(arg=>process.argv.includes(arg)),
    ...(process.argv.includes('--uncapped')?['--kestrel-uncapped']:[]),
             ...(process.argv.includes('--white')?['--kestrel-white']:[]),...(trace?['--kestrel-trace']:[]), ...(full?['--kestrel-full-lap']:[]),
             ...(process.argv.includes('--raster')?['--safe-mode']:[])];
if (process.argv.includes('--kestrel-60') && (process.argv.includes('--balanced') || process.argv.includes('--quality'))) {
  throw Error('Use --kestrel-60 without another preset');
}
for(const [a,b] of [['--kestrel-fast','--kestrel-slow'],['--kestrel-full-rain','--kestrel-half-rain'],
                    ['--rain','--kestrel-rain'],['--full-lap','--kestrel-approach']]){
  if(process.argv.includes(a)&&process.argv.includes(b))throw Error('Choose either '+a+' or '+b);
}
for(const group of [['--kestrel-base1080','--kestrel-base1440','--kestrel-base-native'],
                    ['--kestrel-half-input','--kestrel-input75','--kestrel-input100']]){
  if(group.filter(arg=>flags.includes(arg)).length>1)throw Error('Conflicting resolution probes');
}
// Port Azure uses a static heavy storm. Ember's 600-frame approach starts at
// 2370 m. Specifying --tracks overrides the matching default route.
const defaultTracks=flags.includes('--kestrel-rain')?'harbour':
                    flags.includes('--kestrel-approach')?'ember':'marina,sakura';
const tracks=arg('tracks',smoke?'alpine,mesa,harbour,verde,sakura,marina,quay,cape,ember':defaultTracks).split(',');
const repeats=Number(arg('repeat','1'));
if(trace&&(!Number.isInteger(repeats)||repeats<1||repeats>10))throw Error('Use --repeat=1 through --repeat=10');

// C++ writes the entire frame series on replay completion. Wait for the
// final newline and a stable size before archiving a potentially long lap.
async function readTrace(file){
  for(let attempt=0;attempt<30;attempt++){
    const raw=await fs.readFile(file);
    await wait(100);
    if(raw.at(-1)!==10 || raw.length!==(await fs.stat(file)).size)continue;
    const [header,...rows]=raw.toString('utf8').trimEnd().split(/\r?\n/);
    const columns=header.split(',');
    if(columns.slice(0,3).join(',')!=='update_ms,cpu_sample_ms,gpu_sample_ms')
      throw Error('Unknown frame trace header in '+file);
    // CPU and GPU samples can lag the update. Do not add them to its time.
    // Keep all new diagnostics, in their original order and precision, in raw.
    const times=rows.map(row=>{
      const cells=row.split(',');
      if(cells.length!==columns.length)throw Error('Incomplete trace row in '+file);
      return Number(cells[0]);
    });
    if(times.length<600||times.some(n=>!(n>0)||!Number.isFinite(n)))throw Error('Incomplete frame trace in '+file);
    return {raw,columns,times};
  }
  throw Error('Frame trace write did not finish in '+file);
}
const host='127.0.0.1', port=await find_free_port(host,48810);
const child=spawn_engine(path.join(engine_root,'spartan_d3d12.exe'),engine_root,[
  '--headless','--kestrel-menu','--headless-size='+size,...flags,'--mcp-control','--mcp-port='+port,'--no-steam','--proving-ground','-game','--world','worlds/kestrel.world']);
const client=new EngineClient({host,port,timeout_ms:30000});
const call=(op,args={})=>client.command(op,args,op==='screenshot_take'?90000:30000);
const preset=process.argv.includes('--quality')?'quality':process.argv.includes('--balanced')?'balanced':'performance';
const name='visual_'+preset+'_'+Date.now();
const metadata={preset,build:process.env.KESTREL_BUILD,driver:process.env.KESTREL_DRIVER,
 gpu:process.env.KESTREL_GPU,output:size.split("x").map(Number),flags,captures:[]};
const layerSettings=async settings=>{
  // Optional cvars differ across renderer revisions. Missing counters should
  // not invalidate a baseline run with a previous executable.
  for(const key of ['lens_rain','bloom_scatter','ray_traced_reflections_checkerboard','upscaler_max_input_height']){
    const result=await call('cvar_get',{name:'r.'+key});
    if(result.ok&&result.value!=null)settings[key]=result.value;
  }
};
const capture=async(label)=>{
  const profile=await call('profiler_snapshot');
  const car=await call('vehicle_get');
  const settings={};
  for(const name of ['resolution_scale','rt_half_res','ssao_half_res','ray_traced_reflections',
    'ray_traced_local_shadows','ray_traced_gi','motion_blur','bloom','antialiasing_upsampling','grade.exposure']){
    const value=await call('cvar_get',{name:'r.'+name});
    settings[name]=value.value??null;
  }
  await layerSettings(settings);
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
  if (!process.argv.includes('--no-stills'))await capture('menu');
  const testPhysics=async()=>{
    const p=await call('physics_work_snapshot');
    if(!p.ok)throw Error('physics metrics unavailable '+JSON.stringify(p).slice(0,150));
    return p;
  };
  const logFile=path.join(engine_root,name+'.json');
  const write=async()=>await fs.writeFile(logFile,JSON.stringify(metadata,null,2));
  console.log('report',logFile);
  metadata.args=process.argv.slice(2);
  metadata.garage=[];
  metadata.physics={};
  for(const key of ['assist','threaded']){
    const v=arg(key,null);
    if(v!==null){
      if(v!=='1'&&v!=='0')throw Error('Invalid physics setting');
      const result=await call('cvar_set',{name:'physics.'+key,value:v});
      if(!result.ok)throw Error(JSON.stringify(result));
    }
    const v2=await call('cvar_get',{name:'physics.'+key});
    metadata.physics[key]=v2.ok?v2.value:v2.error;
  }
  console.log('physics settings',metadata.physics);
  const garage=async(name,n)=>{
    const values=[];
    for(let k=0;k<n;k++){
      const {frame,render,cpu_ms,gpu_ms,fps,vsync,target_hz}=await call('profiler_snapshot');
      const p=await testPhysics();
      metadata.garage.push({name,when:Date.now(),frame,render,cpu_ms,gpu_ms,fps,vsync,target_hz,physics:p});
      values.push(p.wait_ms);
      await wait(210);
    }
    console.log('garage',name,'max wait',Math.max(...values));
    await write();
  };
  if(trace)await garage('initial',8);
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
    const balanced=['harbour','marina'].includes(courses[selected]) ? .75 : .83;
    const wanted=flags.includes('--kestrel-half-input')?.50:flags.includes('--kestrel-input75')?.75:
      flags.includes('--kestrel-input100')?1:{quality:1,balanced,performance:.67}[preset];
    for(let i=0;i<3;i++){
      const now=await call('cvar_get',{name:'r.resolution_scale'});
      if(flags.includes('--kestrel-half-input')||Math.abs(Number(now.value)-wanted)<.01)break;
      await press(['F5'],.15,1800);
    }
    const actual=await call('cvar_get',{name:'r.resolution_scale'});
    if(!actual.ok || !Number.isFinite(Number(actual.value)) ||
       (!flags.includes('--kestrel-half-input')&&Math.abs(Number(actual.value)-wanted)>.01))throw Error('Unexpected resolution scale');
  };
  if(smoke){
    // Exercise the real garage, world switch, input path and camera. This
    // short test must not be used as a performance measurement.
    const drives=[];
    for(const id of tracks){
      if(drives.length)await press(['F2'],.15,1500);
      await choose(id);
      await enter();
      const start=await call('vehicle_get');
      if(!start.ok)throw Error(start.error);
      let moving=false;
      for(let attempt=0;attempt<18;attempt++){
        await press(['W'],2,1600);
        const car=await call('vehicle_get');
        if(!car.ok)throw Error(car.error);
        const metres=Math.hypot(...car.position.map((v,i)=>v-start.position[i]));
        if(car.speed_kmh>=9&&metres>1){
          drives.push({id,metres,speed:car.speed_kmh});
          console.log('Driven',id,metres,car.speed_kmh);
          moving=true;
          break;
        }
      }
      if(!moving)throw Error('No acceleration on '+id);
      if(!process.argv.includes('--no-stills'))await capture('drive-'+id);
      metadata.drives=drives;
      await write();
    }
  }else if(process.argv.includes('--sweep')){
    for(const id of ['marina','sakura']){
      if(id!=='marina')await press(['F2']);
      await choose(id);
      await enter();
      await press(['Z']);
      const scans=[[.67,0,0],[.75,0,0],[.83,0,0],[1,0,0],[.83,1,0],[.83,0,1],[.83,1,1],[.83,0,0,0,1],[.83,0,0,1,0],[.83,0,0,1,1,0],[1,1,1,-1,-1]];
      for (const [scale,gi,shadow,half=1,ao=1,rt=1] of scans){
        await press(['R'],.13,400);
        const vars={resolution_scale:scale,ray_traced_gi:gi,ray_traced_local_shadows:shadow,rt_half_res:half,ssao_half_res:ao,ray_traced_reflections:rt};
        for(const [k,v] of Object.entries(vars))await set('r.'+k,v);
        await wait(1600);
        const applied={};
        for(const k of Object.keys(vars))applied[k]=Number((await call('cvar_get',{name:'r.'+k})).value);
        const readings=[];
        for(let i=0;i<8;i++){const p=await call('profiler_snapshot');readings.push([p.fps,p.gpu_ms,p.cpu_ms,p.render.width,p.render.height,p.frame_generation]);await wait(270)}
        console.log('scan', JSON.stringify({id,applied,readings}));
      }
    }
  }else if(trace){
    // Use a clean engine checkout. The engine only enables this path in
    // headless developer mode. It never writes into a player's replay slots.
    const extra=JSON.parse(arg('settings','{}'));
    const controls=['resolution_scale','rt_half_res','ssao_half_res','ray_traced_reflections',
      'ray_traced_local_shadows','ray_traced_gi','motion_blur','bloom','antialiasing_upsampling',
      'grade.exposure','vsync','dynamic_resolution','ray_traced_sun_shadows'];
    let run=0;
    if(process.argv.includes('--graphics')){
      await press(['G']);await capture('graphics');await press(['G']);
    }
    for(const id of tracks){
      if(run){await press(['F2'],.14,1300); await garage('before-'+id,4)}
      await choose(id);
      await enter();
      for(const [key,value] of Object.entries(extra)){
        if(!controls.includes(key)||!Number.isFinite(value))throw Error('Unknown graphics control '+key);
        await set('r.'+key,value);
      }
      if(process.argv.includes('--rain')){await press(['Y']);await press(['Y']);await wait(8000)}
      if(process.argv.includes('--uncapped'))await set('r.vsync',0);
      const settings={};
      for(const key of controls){
        const q=await call('cvar_get',{name:'r.'+key});
        if(!q.ok)throw Error('Cannot read '+key);
        settings[key]=q.value;
      }
      await layerSettings(settings);
      await wait(1800);
      for(let attempt=0;attempt<repeats;attempt++){
        const csv=path.join(engine_root,'logs','kestrel_trace_'+(++run)+'.csv');
        const prior=(await fs.stat(csv).catch(()=>null))?.mtimeMs;
        const video=process.argv.includes('--video');
        if(video){
          const result=await call('video_recording',{action:'start'});
          if(!result.recording)throw Error(result.error||'Video unavailable');
        }
        const t0=Date.now();
        await press(['N'],.1,150);
        const samples=[],start=Date.now();
        let cut=false,misses=0,cutFrame=null;
        for(;;){
          if(Date.now()-start>(full?600000:100000))throw Error('Trace timeout on '+id);
          const snap=await call('profiler_snapshot');
          if(!snap.ok){
            if(child.exitCode!==null||++misses>3)throw Error('Profiler unavailable: '+snap.error);
            console.warn('Skipped profiler sample',snap.error);
            await wait(400);continue;
          }
          misses=0;
          const {frame,render,cpu_ms,gpu_ms,fps,frame_generation,vsync,target_hz,memory}=snap;
          const physics=await testPhysics();
          samples.push({frame,render,cpu_ms,gpu_ms,fps,frame_generation,vsync,target_hz,when:Date.now(),physics,
            vram:memory?.vram_used_mb,budget:memory?.vram_budget_mb});
          if(!cut&&process.argv.includes('--cut')&&samples.length>1&&frame-samples[0].frame>=300){
            cutFrame=frame;await press(['V'],.12,160);cut=true;
          }
          const stat=await fs.stat(csv).catch(()=>null);
          if(stat?.size>0&&stat.mtimeMs!==prior)break;
          await wait(500);
        }
        const t1=Date.now();
        if(video){
          const result=await call('video_recording',{action:'stop'});
          console.log('Recording',result.path,result.error);
        }
        const {raw,columns,times}=await readTrace(csv);
        const occurrence=(metadata.traces??[]).filter(t=>t.stats.id===id).length+1;
        const archive=name+'-'+id+'-'+occurrence+'.csv';
        if(process.argv.includes('--equal-input')){
          const base=flags.includes('--kestrel-base-native')?size:flags.includes('--kestrel-base1440')?'2560x1440':'1920x1080';
          const expected=[size,base,'1920x1080'].join('/');
          const rows=raw.toString('utf8').trim().split(/\r?\n/).slice(1);
          const dimensions=new Set(rows.map(line=>{
            const row=line.split(',');
            return ['output','base','input'].map(part=>['w','h'].map(a=>row[columns.indexOf(part+'_'+a)]).join('x')).join('/');
          }));
          if(dimensions.size!==1||!dimensions.has(expected)){
            await fs.writeFile(path.join(engine_root,'rejected-'+archive),raw,{flag:'wx'});
            throw Error('Excluded from equal-input comparison. Expected '+expected+' measured '+[...dimensions].join(', '));
          }
        }
        await fs.writeFile(path.join(engine_root,archive),raw,{flag:'wx'});
        const sorted=times.slice().sort((a,b)=>a-b);
        const pct=p=>sorted[Math.ceil(p*times.length)-1];
        const duration=times.reduce((sum,t)=>sum+t,0);
        const stats={id,attempt,frames:times.length,updatesPerSecond:1000*times.length/duration,
          over50PerMinute:60000*times.filter(t=>t>50).length/duration,p50:pct(.50),p95:pct(.95),p99:pct(.99),
          over50:times.filter(t=>t>50).length,peakSampleMB:Math.max(...samples.map(s=>s.vram))};
        const worst=Math.max(...times);
        const span=Math.min(times.length,60);
        let sum=0,worstWindow=-1,worstStart=-1;
        for(let i=0;i<times.length;i++){
          sum+=times[i];if(i>=span)sum-=times[i-span];
          if(i>=span-1&&sum>worstWindow){worstWindow=sum;worstStart=i-span+2}
        }
        const maxField=key=>Math.max(...samples.map(s=>s.physics[key]));
        Object.assign(stats,{worst,worstFrame:times.indexOf(worst)+1,worst60start:worstStart,
          worst60avg:+(worstWindow/span).toFixed(3),maxPhysicsWait:maxField('wait_ms'),
          maxSimulation:maxField('simulation_ms'),maxCallbacks:maxField('callbacks_ms'),maxSteps:maxField('steps')});
        console.log('trace',JSON.stringify(stats));
        metadata.traces??=[];
        metadata.traces.push({stats,settings,samples,times,t0,t1,cutFrame,csv:archive,columns});
        await write();
        if(attempt===repeats-1&&!process.argv.includes('--no-stills'))await capture('trace-'+id);
      }
    }
  }else if(process.argv.includes('--marina')){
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
      await wait(1500);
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
      await press(['L']);await capture('reference');await press(['L']);
      await press(['F6']);await capture('hero');await press(['F6']);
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
    await press(['L']); await capture('reference');
    await press(['Q']);await press(['F6']);await capture('side');await press(['F6']);
    await press(['A'],.12,1150);await press(['Q']);await capture('swift');
    await press(['Tab']);await capture('setup');await press(['Tab']);
    await enter();await stats('alpine');
    await press(['W'],4.2,3150);await capture('power');
    const v=await call('vehicle_get');console.log('move',v.speed_kmh,v.position);
    if(!v.ok||v.speed_kmh<9)throw Error(v.error||'No acceleration');
    await press(['Q']);await press(['W','D','Space'],.92,470);await capture('high');
    await wait(500);await press(['F2'],.13,1500);await capture('return');
  }
  console.log('Windows driving OK');
} finally {
  if(child.exitCode===null&&!child.spawn_error){await call('engine_quit').catch(()=>{});if(!await Promise.race([child.exited.then(()=>true),wait(80000,false,{ref:false})]))child.kill()}
  client.close();
}
