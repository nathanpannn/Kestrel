// Local hot laps, championship records and replays shared by Web and Android.
const goals={alpine:70,mesa:82,harbour:84,verde:125,sakura:155,marina:170,quay:110,cape:130,ember:145};
export function benchmark(track,car){
 return Math.ceil((goals[track.id]??track.length/22)*(car.id==='swift'?1.08:1));
}
// v1.8 benchmarks already include the rounded Swift allowance.
export const cupMillis=(track,car)=>benchmark(track,car)*800;
export const target=(track,car)=>cupMillis(track,car)/1000;
export const millis=t=>Math.round(t*1000);
export const earnsCup=(t,c,time)=>time>0&&millis(time)<=cupMillis(t,c);
export function paceTarget(track,car,prefs){
 const factor={vela:98,meridian:98,swift:102}[car.id]??100;
 return Math.round(cupMillis(track,car)*factor*(prefs.simulation?89:84)/10000)/1000;
}
export function mastery(track,car,prefs){
 const m=profile(track,car).mastery;
 return {precision:m.precision,pace:prefs.simulation?m.sim:m.arcade,
   unlocked:m.precision&&(m.arcade||m.sim)};
}
const key=(track,car)=>'kestrel-drive-v1/'+track.id+'/'+car.id;
const memory=new Map();
let denied=false;
export const sessionOnly=()=>denied||memory.size>0;
export function read(name){
 if(memory.has(name))return memory.get(name);
 try{return localStorage.getItem(name)}catch{denied=true;return null}
}
export function save(name,value){
 memory.set(name,value);
 // Retry outstanding records as well as the current preference.
 for(const [k,v] of memory){
   try{
     localStorage.setItem(k,v);
     if(k.startsWith('kestrel-driver-')&&localStorage.getItem(k)!==v)continue;
     memory.delete(k);denied=false;
   }catch(error){
     // Only degrade on a real quota error. Never touch pinned recordings or
     // timing rows. Each successful replacement remains atomic.
     if(error?.name!=='QuotaExceededError'||!/^kestrel-drive-v1\/[a-z]+\/[a-z]+$/.test(k))continue;
     try{
       const data=JSON.parse(v);
       const oldest=Object.values(data.records).filter(row=>row.ghost)
         .sort((a,b)=>(a.at||0)-(b.at||0));
       for(const row of oldest){
         delete row.ghost;
         try{
           localStorage.setItem(k,JSON.stringify(data));
           memory.delete(k);denied=false;
           break;
         }catch{}
       }
     }catch{}
   }
 }
}
function parse(name){
 try{return JSON.parse(read(name))}catch{return null}
}
const time=v=>Number.isFinite(v)&&v>0?v:0;
const modes=['drive','timed','cup','crash'];
const validTimes=a=>Array.isArray(a)&&a.every(t=>time(t));
function profile(track,car){
 const data=parse(key(track,car));
 const old=[track.id==='alpine'?'kestrel-ring-v2':'kestrel-v1',track.id,car.id].join('-');
 const records=Object.create(null);
 if(data?.version===2&&data.records){
   for(const [id,r] of Object.entries(data.records)){
     if(time(r?.best)&&validTimes(r.splits)&&r.splits.length===3&&
       r.splits[0]<r.splits[1]&&r.splits[1]<r.best&&r.splits[2]===r.best)records[id]=r;
   }
 }
 const m=data?.mastery;
 return {version:2,records,mastery:{precision:m?.precision===true,arcade:m?.arcade===true,sim:m?.sim===true},laps:Number.isSafeInteger(data?.laps)?time(data.laps):0,
   last:time(data?.last),medal:data?.medal===true,
   legacy:time(data?.version===2?data.legacy:data?.best)||time(Number(read(old)))};
}
export function summary(track,car,settings){
 const {records,laps,last,medal,legacy}=profile(track,car);
 const best=settings?records[rules(track,car,settings)]?.best:
   Object.values(records).reduce((a,r)=>!a||r.best<a?r.best:a,0);
 return {laps,best:best||0,last,medal,legacy};
}
// A board is a cross-setup summary. Never use its winner as the in-race ghost.
export function cupRow(t,c){
 const {records,medal}=profile(t,c);
 const prefix=[t.id,t.revision??1,c.id,'cup',''].join('/');
 let best=0,setup='';
 for(const [key,r] of Object.entries(records)){
   if(!key.startsWith(prefix))continue;
   const tail=key.slice(prefix.length);
   if(!/^(sim|arcade)\/[01]\/[01]\/[01]\/[01]\/[^/]+$/.test(tail))continue;
   if(!best||millis(r.best)<best){best=millis(r.best);setup=tail}
 }
 const goal=cupMillis(t,c),won=best>0&&best<=goal;
 return {best,goal,gap:best?best-goal:null,won,previous:medal&&!won,setup};
}
export const medals=(tracks,car)=>tracks.map(track=>cupRow(track,car).won);
export function nextCup(tracks,car){
 const ratios=tracks.map(t=>{
   const r=cupRow(t,car);
   return r.won?r.best/r.goal:Infinity;
 });
 return ratios.indexOf(Math.max(...ratios));
}
export function history(track,car){
 const list=parse(key(track,car)+'/history');
 return Array.isArray(list)?list.filter(r=>time(r?.at)&&modes.includes(r.mode)&&
   Number.isFinite(r.duration)&&r.duration>=0&&Number.isSafeInteger(r.laps)&&r.laps>=0&&
   r.settings&&typeof r.settings==='object'&&!Array.isArray(r.settings)&&validTimes(r.times)&&
   (r.practice===undefined||Array.isArray(r.practice)&&r.practice.every(p=>typeof p?.reason==='string'&&time(p.time)))).slice(0,32):[];
}
// Each revision has fixed daylight, grip and weather. Keep comparisons within a class.
function rules(t,c,p){
 return [t.id,t.revision??1,c.id,p.mode??'drive',p.simulation?'sim':'arcade',
   +!!p.manual,+(p.abs!==false),+(p.tc!==false),+(p.stability!==false),p.conditions??'default'].join('/');
}
// Metres along the centreline. The third split is the finish line.
export const gates={alpine:[757,1466],mesa:[468,1125],harbour:[522,1130],verde:[1081,1926],
 sakura:[1170,2075],marina:[1417,3040],quay:[684,1290],cape:[1110,2290],ember:[1080,2300]};

// Timing a practice sector never enters begin() or calls a storage writer.
// Unwrap the S1 approach and S3 finish. Interpolate both boundary crossings.
export function practice(track,sector){
 if(!Number.isInteger(sector)||sector<0||sector>2)throw RangeError('Sector index');
 const bounds=[0,...gates[track.id],track.length];
 const start=bounds[sector],end=bounds[sector+1];
 let prior=start-45,peak=prior,clock=0,started=false,done=false;
 return {
   sector,approach:prior,
   tick(s,dt){
     if(done)return;
     let d=s.distance;
     if(d-prior>track.length/2)d-=track.length;
     if(prior-d>track.length/2)d+=track.length;
     const step=d-prior;
     if(!time(dt)||dt>.125||!Number.isFinite(d)||Math.abs(step)>dt*100+2||d<peak-5){
       done=true;return {reason:'Off course'};
     }
     peak=Math.max(peak,d);
     if(!started&&prior<start&&start<=d){started=true;clock=-dt*(start-prior)/step}
     if(started)clock+=dt;
     s.time=clock;
     if(started&&prior<end&&end<=d){
       done=true;return {time:clock-dt*(d-end)/step};
     }
     prior=d;
   }
 };
}
const sectorTimes=([a,b,c])=>[a,b-a,c-b];
export function compareSectors(sectors,reference){
 const deltas=reference?.map((t,i)=>sectors[i]-t);
 return {sectors,reference,deltas,loss:deltas?deltas.indexOf(Math.max(...deltas)):0};
}

// At 15 Hz, 1560 samples cover 104 seconds. Halve the sampling rate whenever
// the buffer fills so even long drives include the start and the final frame.
// 20 bytes per replay frame, 7 per ghost. All 36 pairs use ~2 MiB of UTF-16
// base64 for one ghost and replay per pairing. Pins are optional and
// separate from the rotating clip. No pin can overwrite a timing record.
const capacity=1560,turn=2*Math.PI;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function write(v,i,s,ghost){
 v.setInt16(i,Math.round(s.x*32));
 v.setInt16(i+2,Math.round(s.z*32));
 v.setInt16(i+4,Math.round(s.yaw*65536/turn));
 v.setInt8(i+6,Math.round(s.steer*200));
 if(ghost)return;
 v.setUint8(i+7,(s.braking?1:0)|(s.drifting?2:0)|(s.ice?4:0)|(s.reverse?8:0)|
   (Math.max(0,s.gear)<<4)|(s.cornerAssist?128:0));
 v.setInt16(i+8,Math.round(s.speed*256));
 v.setUint8(i+10,Math.round(s.rpm/30));
 v.setUint8(i+11,Math.round(s.grip*255));
 v.setInt8(i+12,clamp(Math.round(s.lateralG*48),-127,127));
 v.setInt8(i+13,Math.round(s.slip*3));
 v.setUint8(i+14,Math.round(s.brakeTemp/4));
 v.setUint8(i+15,Math.min(s.lap,255));
 v.setUint16(i+16,Math.round(s.distance*10));
 v.setUint16(i+18,Math.min(65535,Math.round(s.time*10)));
}
function recorder(ghost){
 const size=ghost?7:20,bytes=new Uint8Array((capacity+1)*size);
 const view=new DataView(bytes.buffer);
 let count=0,period=1/15,duration=0;
 return {
   get duration(){return duration},
   tick(s,dt){
     duration+=dt;
     if(duration+1e-7<count*period)return;
     if(count===capacity){
       for(let i=1;i<capacity/2;i++)bytes.copyWithin(i*size,2*i*size,(2*i+1)*size);
       count/=2;period*=2;
     }
     write(view,count++*size,s,ghost);
   },
   pack(s,recordId,end=duration){
     // The extra frame is reserved for the exact finish or exit time.
     if(count>1&&(count-1)*period>=end-1e-8)count--;
     write(view,count*size,s,ghost);
     const data=bytes.subarray(0,(count+1)*size);
     let str='';
     for(let i=0;i<data.length;i+=4096)str+=String.fromCharCode(...data.subarray(i,i+4096));
     const offset=Math.max(0,(s.trafficTime||0)-duration);
     const row=[end,period,btoa(str),offset,recordId,count+1,2];
     row.push(checksum(JSON.stringify(row)));
     return JSON.stringify(row);
   }
 };
}
const empty=()=>null;
// Detect damaged clip payloads, including base64 edits that preserve length.
function checksum(text){
 let hash=0;
 for(let i=0;i<text.length;i++)hash=(Math.imul(hash,31)+text.charCodeAt(i))>>>0;
 return hash;
}
function player(track,packed,ghost,id,best){
 if(!packed)return empty;
 let duration,period,bytes,offset;
 try{
   const row=JSON.parse(packed);
   if(!time(row[0])||!time(row[1])||typeof row[2]!=='string'||row[2].length>43000)return empty;
   if((!ghost||row.length>7)&&row[7]!==checksum(JSON.stringify(row.slice(0,7))))return empty;
   [duration,period]=row;
   if(ghost&&(row[6]!==2||row[4]!==id||duration!==best||
     (row[5]-2)*period>=duration||duration>(row[5]-1)*period+.02))return empty;
   offset=time(row[3]);
   bytes=Uint8Array.from(atob(row[2]),ch=>ch.charCodeAt(0));
   if(row[6]!==2||row[5]*(ghost?7:20)!==bytes.length||
      (row[5]-2)*period>=duration||duration>(row[5]-1)*period+.02)return empty;
 }catch{return empty}
 const size=ghost?7:20,count=bytes.length/size;
 if(!Number.isInteger(count)||count<2||count>capacity+1)return empty;
 const view=new DataView(bytes.buffer),angles=new Float64Array(count);
 // Unwrap absolute yaw once so interpolation and the chase camera don't
 // swing 360° on crossing the negative Z axis.
 for(let i=0;i<count;i++){
   const angle=view.getInt16(i*size+4)*turn/65536;
   angles[i]=i?angle+turn*Math.round((angles[i-1]-angle)/turn):angle;
 }
 return elapsed=>{
   if(!Number.isFinite(elapsed)||elapsed<0||elapsed>duration)return null;
   const i=Math.min(count-2,Math.floor(elapsed/period)),a=i*size,b=a+size;
   const interval=i===count-2?duration-i*period:period;
   const t=interval>0?clamp((elapsed-i*period)/interval,0,1):1;
   const mix=(x,y)=>x+(y-x)*t;
   const int16=o=>mix(view.getInt16(a+o),view.getInt16(b+o));
   const int8=o=>mix(view.getInt8(a+o),view.getInt8(b+o));
   const uint8=o=>mix(bytes[a+o],bytes[b+o]);
   const pose={x:int16(0)/32,z:int16(2)/32,yaw:mix(angles[i],angles[i+1]),steer:int8(6)/200};
   if(ghost)return pose;
   const ix=t<.5?a:b,flags=bytes[ix+7];
   const distance=view.getUint16(ix+16)/10;
   let low=0,high=track.segments.length;
   while(low+1<high){
     const mid=(low+high)>>1;
     if(track.segments[mid].distance>distance)high=mid;
     else low=mid;
   }
   return {...pose,distance,nearest:low,rivals:track.trafficAt?.(elapsed+offset)??[],
     braking:!!(flags&1),drifting:!!(flags&2),
     ice:!!(flags&4),reverse:!!(flags&8),gear:flags&8?-1:(flags>>4)&7,
     cornerAssist:!!(flags&128),speed:int16(8)/256,rpm:uint8(10)*30,grip:uint8(11)/255,
     lateralG:int8(12)/48,slip:int8(13)/3,brakeTemp:uint8(14)*4,lap:bytes[ix+15],
     time:view.getUint16(ix+18)/10,spin:(angles[i+1]-angles[i])/(interval||period),
     roll:clamp(int8(12)/58,-1,1),pitch:flags&1?-1:0,ghost:null,started:true};
 };
}
const build=globalThis.document?.querySelector('meta[name=application-version]')?.content??'test';
const replayEditions=['1.7.0','1.8.0','1.9.0','1.9.1','1.10.0'];
const readableBuilds=new Set([build,...replayEditions.slice(0,replayEditions.indexOf(build)+1)]);
const clipKey=(track,car,pin)=>key(track,car)+(pin?'/pinned':'/replay');
export function clip(track,car,pin=false){
 const packed=read(clipKey(track,car,pin));
 if(!packed)return {play:empty};
 const bad={play:empty,error:'Damaged recording'};
 try{
   const [duration,,,,meta]=JSON.parse(packed);
   // Pose format, gates and rules are unchanged between these releases.
   // Keep the original bytes for checksum and circuit validation below.
   if(!meta||!readableBuilds.has(meta.build))return {play:empty,error:'Different game version'};
   if(meta.revision!==(track.revision??1))return {play:empty,error:'Different circuit version'};
   if(!modes.includes(meta.mode)||meta.mode!==meta.settings.mode||
      meta.rules!==rules(track,car,meta.settings)||!Array.isArray(meta.gates)||meta.gates.length>2||
      !meta.gates.every((t,i)=>time(t)&&t<=duration&&(!i||t>meta.gates[i-1])))return bad;
   const playback=player(track,packed,false);
   if(playback===empty)return bad;
   const ref=profile(track,car).records[meta.rules];
   const ghost=player(track,ref?.ghost,true,meta.rules+'/'+ref?.best,ref?.best);
   function play(elapsed){
     const s=playback(elapsed);
     if(s&&meta.clean)s.ghost=ghost(elapsed);
     return s;
   }
   return {play,duration,mode:meta.mode,gates:meta.gates,clean:meta.clean===true,simulation:!!meta.settings.simulation};
 }catch{return bad}
}
export const replay=(track,car,pin=false)=>clip(track,car,pin).play;
export const hasReplay=(track,car,pin=false)=>replay(track,car,pin)!==empty;
export function pinLap(track,car){
 if(!clip(track,car).clean)return false;
 save(clipKey(track,car,true),read(clipKey(track,car,false)));
 return true;
}
export function discardClip(track,car,pin=false){
 // Replace with an empty value so blocked storage uses the same retry path.
 save(clipKey(track,car,pin),'');
}

export function begin(track,car,settings={}){
 const id=key(track,car),stats=profile(track,car);
 const setup=Object.fromEntries(Object.entries(settings).filter(([,v])=>['number','string','boolean'].includes(typeof v)));
 const mode=setup.mode??'drive';
 setup.mode=mode;
 const meta={mode,settings:setup,rules:rules(track,car,setup),revision:track.revision??1,build,gates:[],clean:false};
 const log={at:Date.now(),mode,settings:setup,duration:0,laps:0,best:0,last:0,times:[],practice:[]};
 const session=recorder(false),length=track.length;
 let playback,finished=false,current,ref,ghost,signature,reason,prior,peak,clock,splits,crossed,carry;
 let exits,contact;
 function restart(distance=0,elapsed=0){
   signature=rules(track,car,settings);
   ref=stats.records[signature];
   ghost=player(track,ref?.ghost,true,signature+'/'+ref?.best,ref?.best);
   reason=mode!==(settings.mode??'drive')?'Event changed':mode==='crash'?'Crash test':!modes.includes(mode)?'Playback':'';
   prior=peak=distance;clock=elapsed;splits=[];crossed=false;
   current=recorder(true);
   exits=0;contact=false;
 }
 restart();
 function invalidate(why){reason||=why}
 function checkpoint(s){
   save(id+'/replay',session.pack(s,meta));
   log.duration=Math.round(session.duration*100)/100;
   const rows=history(track,car).filter(row=>row.at!==log.at);
   save(id+'/history',JSON.stringify([log,...rows].slice(0,32)));
 }
 return {
   get reason(){return reason},
   // Estimate the live delta by interpolating the reference split clock by distance.
   delta(d){
     if(!ref||reason||!gates[track.id])return null;
     const [a,b]=gates[track.id],i=d<a?0:d<b?1:2;
     const x=[0,a,b,length],y=[0,...ref.splits];
     return clock-(y[i]+(y[i+1]-y[i])*(d-x[i])/(x[i+1]-x[i]));
   },
   get gate(){return gates[track.id]?.[splits.length]},
   get missingGhost(){return !!ref&&ghost===empty},
   invalidate,
   tick(s,dt){
     if(finished||mode==='replay')return;
     if(rules(track,car,settings)!==signature)invalidate('Rules changed');
     if(s.crashTest||s.playback)invalidate('Practice mode');
     // A faster rival follows the original recorded line and has no collision
     // body. Sector comparisons still use the unmodified compatible best.
     s.ghost=settings.ghost&&!reason?ghost(s.time/(settings.paceGhost?.98:1)):null;
     if(!s.started&&!session.duration&&Math.abs(s.speed)<.2)return;
     if(!time(dt)||dt>.125||!Number.isFinite(s.distance+s.x+s.z+s.yaw+s.steer+s.speed)){
       invalidate('Interrupted');return;
     }
     session.tick(s,dt);
     if(s.barrier)contact=true;
     if(meta.clean)meta.clean=false;
     if(!s.started){if(clock)invalidate('Reset');return}
     current.tick(s,dt);
     const d=s.distance,wrap=prior>length*.95&&d<length*.05;
     const end=d+(wrap?length:0),advance=end-prior;
     const segment=track.segments?.[s.nearest];
     const along=d-segment?.distance;
     if(!segment||along<-.01||along>segment.length+.01||
        Math.hypot(s.x-segment.x-along*segment.dx,s.z-segment.z-along*segment.dz)>10||
        !(length>0)||d<0||d>length||Math.abs(advance)>dt*100+2)invalidate('Missed checkpoint');
     if(end<peak-5)invalidate('Wrong way');
     if(crossed)invalidate('Missed finish');
     const gate=gates[track.id]?.[splits.length];
     if(!reason&&prior<gate&&end>=gate){
       const t=clock+dt*(gate-prior)/advance;
       const delta=ref?t-ref.splits[splits.length]:0;
       if(!log.laps&&!log.practice.length)meta.gates.push(session.duration-dt*(end-gate)/advance);
       const side=(s.x-segment.x)*segment.dz-(s.z-segment.z)*segment.dx;
       if(Math.abs(side)<=3)exits++;
       splits.push(t);
       s.notice='S'+splits.length+'  '+t.toFixed(2)+' s'+(ref?'  '+(delta>0?'+':'')+
         delta.toFixed(2)+(delta>0?' BEHIND':delta<0?' AHEAD':' EVEN'):'');
       s.noticeTime=2.5;
     }
     clock+=dt;peak=Math.max(peak,end);prior=d;
     if(wrap){
       if(advance<=0||s.speed<=0)invalidate('Wrong way');
       crossed=true;carry=advance>0?dt*d/advance:0;
     }
   },
   lap(result,s){
     if(finished||mode==='replay'||!current.duration)return null;
     if(!crossed||splits.length!==2||!s.started||s.distance!==prior||s.speed<=0)invalidate('Missed checkpoint');
     if(rules(track,car,settings)!==signature)invalidate('Rules changed');
     if(s.crashTest||s.playback)invalidate('Practice mode');
     if(!time(result)||Math.abs(result-clock)>.001)invalidate('Invalid time');
     const raw=result-carry;
     const elapsed=reason?clock:mode==='cup'?millis(raw)/1000:raw;
     const outcome={reason,time:elapsed,best:ref?.best||0,medal:false,pb:false};
     if(reason){
       log.practice=[...log.practice.slice(-31),{reason,time:elapsed}];
     }else{
       stats.laps++;log.laps++;
       stats.last=log.last=elapsed;
       log.times=[...log.times.slice(-31),elapsed];
       if(!log.best||elapsed<log.best)log.best=elapsed;
       if(mode==='cup'&&earnsCup(track,car,elapsed)){
         outcome.medal=!cupRow(track,car).won;stats.medal=true;
       }
       if(mode==='cup'){
         const m=stats.mastery,handling=setup.simulation?'sim':'arcade';
         outcome.precision=!contact&&exits===2;
         outcome.pace=elapsed<=paceTarget(track,car,setup);
         const before=m.precision&&(m.arcade||m.sim);
         m.precision||=outcome.precision;
         m[handling]||=outcome.pace;
         outcome.unlock=!before&&m.precision&&(m.arcade||m.sim);
         meta.clean=!contact&&log.laps===1&&!log.practice.length&&signature===meta.rules;
       }
       Object.assign(outcome,compareSectors(sectorTimes([...splits,elapsed]),ref&&sectorTimes(ref.splits)));
       if(!ref||(mode==='cup'?millis(elapsed)<millis(ref.best):elapsed<ref.best)){
         outcome.pb=true;outcome.best=elapsed;
         stats.records[signature]={best:elapsed,splits:[...splits,elapsed],
           ghost:current.pack(s,signature+'/'+elapsed,elapsed),at:Date.now()};
         // Keep three recent unpinned ghosts per pairing. A dropped ghost
         // never removes the record, split times, medal or pinned clip.
         const others=Object.values(stats.records).filter(r=>r!==stats.records[signature]&&r.ghost)
           .sort((a,b)=>(b.at||0)-(a.at||0));
         for(const r of others.slice(2))delete r.ghost;
       }
       // Commit the score and its ghost in one atomic localStorage replacement.
       save(id,JSON.stringify(stats));
     }
     checkpoint(s);
     if(crossed){s.time=carry;restart(s.distance,carry)}
     return outcome;
   },
   finish(s){
     if(!finished&&session.duration>0){
       if(clock>.1)log.practice.push({reason:reason||'Interrupted',time:clock});
       checkpoint(s);
     }
     finished=true;
   },
   playback(elapsed){
     playback??=replay(track,car);
     return playback(elapsed);
   }
 };
}
