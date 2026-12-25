import { find_free_port, spawn_engine, wait_for_bridge } from './headless.mjs';
import { EngineClient } from './engine_client.mjs';
import { engine_root } from './project_paths.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
const host='127.0.0.1', port=await find_free_port(host,48810);
// Match the Alpine centreline in art/routes.mjs. Positive offset is right.
const offsetAt=(x,z)=>400-Math.hypot(400-x,z);
const station=([x,,z])=>400*Math.atan2(z,400-x);
const child=spawn_engine(path.join(engine_root,'spartan_d3d12_development.exe'),engine_root,[
  '--headless',...(process.argv.includes('--garage')?['--kestrel-menu']:[]),...(process.argv.includes('--native')?['--headless-size=2560x1600']:process.argv.includes('--hd')?['--headless-size=1920x1080']:[]),'--mcp-control','--mcp-port='+port,'--no-steam','--proving-ground','-game','--world','worlds/kestrel.world']);
const client=new EngineClient({host,port,timeout_ms:30000});
const call=(op,args={})=>client.command(op,args,op==='screenshot_take'?90000:30000);
const name=(process.argv.includes('--course')?'course_':'impact_')+Date.now();
const capture=async(label)=>{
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
const drive=async(action)=>{
  const r=await call('sequencer_drive',{action,name});
  console.log(action,r.ok,r.error??r.samples,r.impacts);
  if (!r.ok) throw Error(String(r.error));
  return r;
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
  console.log('telemetry',await call('vehicle_telemetry',{include_csv:false,include_skeleton:false}));
  console.log('profile',(await call('profiler_snapshot')).ok);
  let ready=0;
  for(let i=0;i<200 && ready<4;i++){
    await wait(1100);
    const stats=await call('engine_status');
    if(i%5===0) console.log('compiling',stats.shaders_compiling,stats.pipelines_compiling);
    if(!stats.ok) throw Error(JSON.stringify(stats));
    ready=(stats.shaders_compiling+stats.pipelines_compiling===0)?ready+1:0;
  }
  if(ready<4) throw Error('Renderer warm-up timed out');
  for(const name of ['r.ray_traced_reflections','r.ray_traced_gi','r.ray_traced_sun_shadows','r.ray_traced_local_shadows','r.tonemapping','r.ssao','r.subsurface_scattering','r.bloom','r.atmosphere.ground_mist','r.atmosphere.mist_density']){
    const state=await call('cvar_get',{name});
    console.log(name, state.value??state.error);
    if(name==='r.tonemapping' && Number(state.value)!==0)throw Error('ACES is not active');
    if(['r.ssao','r.subsurface_scattering','r.bloom','r.atmosphere.mist_density'].includes(name) && !(Number(state.value)>0))throw Error('Inactive: '+name);
  }
  await capture('start');
  if(process.argv.includes('--garage')){
    const press=async(key,ms=650)=>{
      const result=await call('input_inject',{keys:[key],duration:.14});
      if(!result.ok)throw Error(result.error);
      await wait(ms);
    };
    const readyDrive=async(course)=>{
      await wait(1200);
      for(let n=0;n<80;n++){
        const s=await call('engine_status');
        if(s.ready && s.mode==='playing' && !s.shaders_compiling && !s.pipelines_compiling){
          await wait(1800);
          const file=course==='alpine'?'kestrel.world':'kestrel_'+course+'.world';
          if(path.basename(s.world_path)!==file)throw Error('Expected '+file+', loaded '+s.world_path);
          console.log('loaded',file,JSON.stringify((await call('vehicle_get'))).slice(0,310));
          return;
        }
        await wait(700);
      }
      throw Error('Course load timeout');
    };
    const tour=process.argv.includes('--tour');
    const lineup=[['meridian','mesa'],['vela','harbour'],['swift','verde'],
                  ['kestrel','sakura'],['meridian','marina'],['vela','quay'],
                  ['swift','cape'],['kestrel','ember'],['meridian','alpine']];
    for(const [name,course] of tour ? lineup : lineup.slice(0,3)){
      if(tour)await press('S');
      await press('D',1800);
      await capture(tour ? name+'_'+course : name);
      if(!tour)continue;
      await press('Enter');
      await readyDrive(course);
      await press('W',800);
      const v=await call('vehicle_get');
      if(!v.ok || v.speed_kmh<.3)throw Error('Unable to move on '+course);
      await call('input_inject',{keys:['W'],duration:3.5});
      await wait(3100);
      const car=await call('vehicle_get');
      if(car.speed_kmh<10) throw Error('No acceleration');
      console.log('drive',name,course,car.speed_kmh,car.position);
      await capture(course);
      await press('F2',1200);
    }
    console.log('garage passed');
    process.exitCode=0;
  }
  if(process.argv.includes('--keyboard')){
    // Sample the smoothed controls without letting MCP take over the vehicle.
    for(const [keys,throttle,brake,steer] of [
      [['W'],1,0,0], [['W','A'],1,0,-1], [['D'],0,0,1], [['S'],0,1,0], [['A','D'],0,0,0],
      [['Arrow_Up','Arrow_Right'],1,0,1], [['Arrow_Down','Arrow_Left'],0,1,-1], [[],0,0,0]
    ]){
      await call('input_inject',{release:true});
      if(keys.length){
        const result=await call('input_inject',{keys,duration:1.25});
        if(!result.ok)throw Error(result.error);
      }
      const start=Date.now();
      const active=(value,direction)=>direction ? value*direction>.2 : Math.abs(value)<.10;
      while(true){
        await wait(100);
        const v=await call('vehicle_get');
        if(!v.ok || v.mcp_controlled)throw Error(v.error||'Expected keyboard control');
        if(active(v.throttle,throttle) && active(v.brake,brake) && active(v.steering,steer)){
          console.log('keyboard',keys.join('+')||'released',v.throttle,v.brake,v.steering,v.speed_kmh);
          break;
        }
        if(Date.now()-start>1150)throw Error('Unexpected controls for '+keys+': '+[v.throttle,v.brake,v.steering]);
      }
    }
    if(process.argv.includes('--course')){
      await call('input_inject',{keys:['R'],duration:.2});
      await wait(1050);
    }
  }
  if(process.argv.includes('--rails')){
    for(const [key,scale] of [['F5',1],['F5',.67]]){
      const result=await call('input_inject',{keys:[key],duration:.18});
      await wait(1200);
      const actual=Number((await call('cvar_get',{name:'r.resolution_scale'})).value);
      console.log('graphics',key,actual);
      if(!result.ok || Math.abs(actual-scale)>.005) throw Error('Preset switch failed');
    }
    for(const side of [1,-1]){
      // R also repairs the car. A plain vehicle_reset only moves it.
      await call('vehicle_enter',{mcp_controlled:false});
      if(!(await call('input_inject',{keys:['R'],duration:.2})).ok) throw Error('grid reset failed');
      await wait(900);
      const initial=await call('vehicle_telemetry',{include_csv:false,include_skeleton:false});
      if(initial.proving_ground?.energy_j!==0)throw Error('Repair failed');
      const rail=9.93;
      let steering=0, peak=0, closest=0, contact=0, z=0;
      const limit=performance.now()+12000;
      while(performance.now()<limit){
        const car=await call('vehicle_set_input',{throttle:contact?0:1,brake:contact?1:0,handbrake:0,steering});
        if(!car.ok) throw Error(car.error);
        const x=side*offsetAt(car.position[0],car.position[2]);
        z=station(car.position);
        closest=Math.max(closest,x);
        peak=Math.max(peak,car.speed_kmh);
        if(x>rail || z>85)throw Error('Missed rail at '+car.position);
        if(z>14)steering=.72*side;
        if(closest>rail-3){
          const state=(await call('vehicle_telemetry',{include_csv:false,include_skeleton:false})).proving_ground;
          if(!contact && state.energy_j>0){
            console.log('hit',side,car.position,'energy',state.energy_j,'peak km/h',peak);
            contact=performance.now();
          }
          if(contact && performance.now()-contact>1300)break;
        }
        await wait(45);
      }
      if(!contact || closest>rail || closest<rail-3 || peak<35)throw Error('Rail test failed '+[side,closest,z,peak]);
      console.log('rail passed',side,'closest center',closest,'rail',rail);
      await capture(side>0?'right':'left');
    }
  } else if(process.argv.includes('--wheel')){
    for (const key of ['F6','V','V','V']) {
      await call('input_inject',{keys:[key],duration:.21});
      await wait(850);
    }
    await wait(2200);
    await capture('wheel');
  } else if(process.argv.includes('--beauty')){
    const press=async key=>{
      const result=await call('input_inject',{keys:[key],duration:.2});
      if(!result.ok) console.log('input',key,result.error);
      await wait(850);
    };
    await press('F6');
    await capture('alpine');
    if(process.argv.includes('--gallery')){
      await press('F7');
      await wait(6500);
      await press('F7');
      await capture('coupe');
      await press('C');
      for(const name of ['hood','interior','wheel','chase']){
        await press('V');
        await wait(900);
        await capture(name);
      }
    }
    await press('T');
    await wait(9800);
    await capture('night');
    for(let i=0;i<3;i++)await press('Y');
    await wait(8100);
    await capture('storm');
  } else if(process.argv.includes('--course')){
    // Input-only pass. Follow the outer lane and slow before the ice.
    await call('input_inject',{keys:['G'],duration:.2});
    await wait(650);
    const key=await call('input_inject',{keys:['Arrow_Up'],duration:1.2});
    if(!key.ok) throw Error(key.error);
    await wait(970);
    const keyboard=await call('vehicle_list');
    console.log('keyboard km/h',keyboard.cars[0].speed_kmh);
    if(!(keyboard.cars[0].speed_kmh>1)) throw Error('No keyboard acceleration');
    let car=await call('vehicle_set_input',{throttle:.9,brake:0,handbrake:0,steering:0});
    const seen=new Set();
    const frames=async()=>{
      const t=performance.now(),s=await call('engine_status');
      return [(performance.now()+t)/2,s.frame_number];
    };
    const startFrame=await frames();
    let prevFrame=startFrame;
    const fps=(a,b)=>Math.round(10000*(b[1]-a[1])/(b[0]-a[0]))/10;
    const limit=Date.now()+120000;
    let logAt=0;
    while(Date.now()<limit && station(car.position)<1045){
      await wait(80);
      const [wx,,wz]=car.position, [vx,,vz]=car.linear_velocity;
      const z=station(car.position), x=offsetAt(wx,wz);
      const lateralSpeed=((400-wx)*vx-wz*vz)/(400-x);
      const request=Math.max(-.23,Math.min(.23,.016-.068*(x+2.1)-.145*lateralSpeed));
      const steering=request+.035*Math.sign(request);
      const target=z<675?72:38;
      const throttle=Math.max(0,Math.min(1,.16+.085*(target-car.speed_kmh)));
      car=await call('vehicle_set_input',{throttle,steering,brake:car.speed_kmh>target+4?.22:0});
      if(!car.ok) throw Error(car.error);
      if(z>=logAt) {
        const state=(await call('vehicle_telemetry',{include_csv:false,include_skeleton:false})).proving_ground;
        console.log('road',Math.round(z),x.toFixed(2),car.speed_kmh.toFixed(1),state.surface,state.depth_m,state.grip,state.energy_j);
        if(z<780 && (state.surface!=='Dry' || state.depth_m>0))throw Error('Standing water on racing line');
        const current=await frames();
        if(logAt)console.log('segment fps',logAt,fps(prevFrame,current));
        prevFrame=current;
        seen.add(state.surface);
        if(process.argv.includes('--rolling')){
          if(logAt===150)await capture('dry');
          if(logAt===350)await capture('rolling');
          if(logAt===600)await capture('ridge');
        }
        logAt+=50;
        if(state.energy_j>0 || Math.abs(x)>8) throw Error('Course deviation');
      }
    }
    const turn=process.argv.includes('--turn'), loop=process.argv.includes('--loop');
    if(!turn && !loop)await call('vehicle_set_input',{throttle:0,brake:1,steering:0});
    if(station(car.position)<1000 || !['Dry','Ice'].every(s=>seen.has(s)) || seen.size!==2) throw Error('Incomplete course');
    console.log('course fps',fps(startFrame,await frames()));
    if(!turn && !loop)await capture('completed');
    console.log('course passed',Array.from(seen));
    if(loop){
      // Use discrete key presses from the ice sector to the southbound arc.
      await call('vehicle_enter',{mcp_controlled:false});
      const deadline=performance.now()+48000;
      let lastSide=0, lastKey='', lastLog=0, peakOffset=0, exit=false;
      let minSpeed=Infinity, maxSpeed=0, presses=0;
      while(performance.now()<deadline){
        car=await call('vehicle_get');
        if(!car.ok || car.mcp_controlled)throw Error('Keyboard did not take control');
        const [x,,z]=car.position,[vx,,vz]=car.linear_velocity;
        const speed=car.speed_kmh;
        const offset=offsetAt(x,z);
        const predicted=offsetAt(x+.65*vx,z+.65*vz);
        const keys=[];
        if(speed<58) keys.push('W');
        else if(speed>64)keys.push('S');
        const side=predicted<-.45 ? 1 : predicted>.65 ? -1 : 0;
        if(side) keys.push(side>0?'D':'A');
        if(side>0 && lastSide!==side)presses++;
        lastSide=side;
        if(lastKey!==keys.join('+')){
          const r=await call('input_inject',{release:true,...(keys.length?{keys,duration:25}:{})});
          if(!r.ok)throw Error(r.error);
          lastKey=keys.join('+');
        }
        if(performance.now()-lastLog>420){
          console.log('bend',x.toFixed(1),z.toFixed(1),speed.toFixed(1),car.steering.toFixed(3),lastKey||'coast');
          lastLog=performance.now();
        }
        minSpeed=Math.min(minSpeed,speed); maxSpeed=Math.max(maxSpeed,speed);
        peakOffset=Math.max(peakOffset,Math.abs(offset));
        if(Math.abs(offset)>7.5)throw Error('Left asphalt at '+car.position);
        if(x>790 && z<-20 && vz<0){exit=true;break;}
        await wait(85);
      }
      await call('input_inject',{release:true});
      const state=(await call('vehicle_telemetry',{include_csv:false,include_skeleton:false})).proving_ground;
      if(!exit || state.energy_j!==0 || !presses)throw Error('Loop incomplete or impact detected: '+state.energy_j);
      console.log('keyboard loop passed',JSON.stringify({minSpeed,maxSpeed,peakOffset,presses,impact:state.energy_j}));
      await capture('return');
    } else if(turn){
      // Continue straight beyond the last gate and impact the curved wall.
      const timeout=performance.now()+15000;
      let hit=false, peakOutward=0;
      while(performance.now()<timeout){
        car=await call('vehicle_set_input',{throttle:hit?0:.27,brake:hit?1:0,steering:0});
        if(!car.ok)throw Error(car.error);
        const [x,,z]=car.position;
        peakOutward=Math.max(-offsetAt(x,z),peakOutward);
        if(peakOutward>9.93)throw Error('Car escaped the outside curve');
        const d=(await call('vehicle_telemetry',{include_csv:false,include_skeleton:false})).proving_ground;
        if(!hit && d.energy_j>0){
          console.log('turn hit',x,z,'energy',d.energy_j);
          hit=true;
        }
        if(hit && Math.abs(car.speed_kmh)<4)break;
        await wait(50);
      }
      if(!hit || peakOutward<7)throw Error('Expected outside wall contact, peak offset '+peakOutward);
      console.log('turn passed',peakOutward);
      await capture('turn');
    }
  } else if(!process.argv.includes('--scene-only') && !process.argv.includes('--keyboard') && !process.argv.includes('--garage')) {
    await wait(2000);
    await drive('record');
    for(let i=0;i<2;i++) {await call('input_inject',{keys:['G'],duration:.2});await wait(850);}
    const start=await call('vehicle_set_input',{throttle:1,brake:0,steering:0,handbrake:0});
    if(!start.ok) throw Error(JSON.stringify(start));
    let moving=false;
    for(let i=0;i<55;++i){
      await wait(750);
      const list=await call('vehicle_list');
      const car=list.vehicles?.[0]??list.cars?.[0];
      console.log(car?.speed_kmh,JSON.stringify(car?.position));
      if(!car || !list.ok) throw Error(JSON.stringify(list).slice(0,400));
      if(car.speed_kmh>12) moving=true;
      if(moving && car.speed_kmh<8) break;
    }
    await call('vehicle_set_input',{throttle:0,brake:0,handbrake:1});
    const d=await call('vehicle_telemetry',{include_csv:false,include_skeleton:false});
    console.log('damage',JSON.stringify(d).slice(0,1200));
    await drive('stop');
    await wait(5100);
    await capture('finish');
    const saved=await drive('save');
    if(saved.ok){await drive('load'); await drive('review'); await wait(800); await drive('live');}
    await call('vehicle_enter',{mcp_controlled:false});
    await call('input_inject',{keys:['G'],duration:.2});
    await wait(650);
    for(const key of ['R','Y','Y','Y']) {
      await call('input_inject',{keys:[key],duration:.15}); await wait(550);
    }
    await wait(9500);
    const rain=(await call('vehicle_telemetry',{include_csv:false,include_skeleton:false})).proving_ground;
    console.log('rain',JSON.stringify(rain));
    if(rain?.weather!==3 || !(rain.wetness>.1) || rain.energy_j!==0) throw Error('Repair or storm command failed');
    await capture('rain');
    for(let i=0;i<2;++i){ await call('input_inject',{keys:['V'],duration:.2}); await wait(950); }
    await wait(5000);
    await capture('cabin');
    if(!(d.proving_ground?.energy_j>0 && d.proving_ground?.panel_mask>0 && d.proving_ground?.shards>0 && d.proving_ground.engine_damage>0)) throw Error('Expected coupled collision and fracture');
    if(!moving) throw Error('Throttle did not accelerate car');
  }
}finally{
  if (child.exitCode===null && !child.spawn_error){
    await call('engine_quit').catch(()=>{});
    if(!await Promise.race([child.exited.then(()=>true),wait(120000,false,{ref:false})])) child.kill();
  }
  client.close();
}
