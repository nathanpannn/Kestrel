// Local hot laps, championship records and replays shared by Web and Android.
const goals={alpine:70,mesa:82,harbour:84,verde:125,sakura:155,marina:170,quay:110};
export function target(track,car){
 return Math.ceil((goals[track.id]??track.length/22)*(car.id==='swift'?1.08:1));
}
const key=(track,car)=>'kestrel-drive-v1/'+track.id+'/'+car.id;
const memory=new Map();
function read(name){
 if(memory.has(name))return memory.get(name);
 try{return localStorage.getItem(name)}catch{return null}
}
function save(name,value){
 // Denied storage or quota exhaustion shouldn't interrupt a drive.
 try{localStorage.setItem(name,value);memory.delete(name)}
 catch{memory.set(name,value)}
}
function parse(name){
 try{return JSON.parse(read(name))}catch{return null}
}
const time=v=>Number.isFinite(v)&&v>0?v:0;
export function summary(track,car){
 const stats=parse(key(track,car));
 const old=[track.id==='alpine'?'kestrel-ring-v2':'kestrel-v1',track.id,car.id].join('-');
 return {laps:time(stats?.laps),best:time(stats?.best)||time(Number(read(old))),
   last:time(stats?.last),medal:stats?.medal===true};
}
export const medals=(tracks,car)=>tracks.map(track=>summary(track,car).medal);
export function history(track,car){
 const list=parse(key(track,car)+'/history');
 return Array.isArray(list)?list:[];
}

// At 15 Hz, 1560 samples cover 104 seconds. Halve the sampling rate whenever
// the buffer fills so even long drives include the start and the final frame.
// 20 bytes per replay frame, 7 per ghost. All 28 pairs take ~3 MiB as UTF-16
// base64 with room left over for history, settings and records.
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
   pack(s){
     // The extra frame is reserved for the exact finish or exit time.
     write(view,count*size,s,ghost);
     const data=bytes.subarray(0,(count+1)*size);
     let str='';
     for(let i=0;i<data.length;i+=4096)str+=String.fromCharCode(...data.subarray(i,i+4096));
     const offset=Math.max(0,(s.trafficTime||0)-duration);
     return JSON.stringify([duration,period,btoa(str),offset]);
   }
 };
}
const empty=()=>null;
function player(track,packed,ghost){
 if(!packed)return empty;
 let duration,period,bytes,offset;
 try{
   const row=JSON.parse(packed);
   if(!time(row[0])||!time(row[1])||typeof row[2]!=='string'||row[2].length>43000)return empty;
   [duration,period]=row;
   offset=time(row[3]);
   bytes=Uint8Array.from(atob(row[2]),ch=>ch.charCodeAt(0));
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
export const replay=(track,car)=>player(track,read(key(track,car)+'/replay'),false);
export const hasReplay=(track,car)=>replay(track,car)!==empty;

export function begin(track,car,settings={}){
 const id=key(track,car),stats=summary(track,car);
 const setup={};
 for(const [k,v] of Object.entries(settings)){
   if(['boolean','number','string'].includes(typeof v))setup[k]=v;
 }
 const log={at:Date.now(),mode:setup.mode||'drive',settings:setup,
   duration:0,laps:0,best:0,last:0,times:[]};
 const session=recorder(false);
 let current=recorder(true),bestGhost=player(track,read(id+'/ghost'),true);
 let playback,finished=false;
 function checkpoint(s){
   save(id+'/replay',session.pack(s));
   log.duration=Math.round(session.duration*100)/100;
   const rows=history(track,car).filter(row=>row?.at!==log.at);
   save(id+'/history',JSON.stringify([log,...rows].slice(0,32)));
 }
 return {
   tick(s,dt){
     if(finished||log.mode==='replay')return;
     s.ghost=settings.ghost?bestGhost(s.time):null;
     if(!s.started&&!session.duration&&Math.abs(s.speed)<.2)return;
     session.tick(s,dt);
     if(s.started)current.tick(s,dt);
   },
   lap(result,s){
     if(finished||!time(result)||!current.duration)return;
     stats.laps++;log.laps++;
     stats.last=log.last=result;
     log.times.push(result);
     if(log.times.length>32)log.times.shift();
     if(!log.best||result<log.best)log.best=result;
     if(log.mode==='cup'&&result<=target(track,car))stats.medal=true;
     if(!stats.best||result<stats.best){
       stats.best=result;
       const packed=current.pack(s);
       save(id+'/ghost',packed);
       bestGhost=player(track,packed,true);
     }
     save(id,JSON.stringify(stats));
     checkpoint(s);
     current=recorder(true);
   },
   finish(s){
     if(!finished&&session.duration>0)checkpoint(s);
     finished=true;
   },
   playback(elapsed){
     playback??=replay(track,car);
     return playback(elapsed);
   }
 };
}
