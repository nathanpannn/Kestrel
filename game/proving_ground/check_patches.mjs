import {routes,roadFrames} from './art/routes.mjs';
import {dressRoad} from './art/markings.mjs';
import {Pack} from './art/geometry.mjs';

for(const [name,path] of Object.entries(routes)){
 const world=new Pack(),m=(tag,mat)=>world.part(tag,mat),count=path.length;
 const emit=dressRoad({name,m,...roadFrames(path),count,steel:m('zinc',[]),black:m('graphite',[])});
 for(let k=0;k<count;k++){
   const s=(k+.5)*2*Math.PI*400/count;
   emit(k,name==='alpine'&&s>=780&&s<1020);
 }
 const {v,i}=world.groups.get('decals');
 const area=(a,b,c)=>(v[b+2]-v[a+2])*(v[c]-v[a])-(v[b]-v[a])*(v[c+2]-v[a+2]);
 let total=0,bad=0;
 for(let j=0;j<i.length;j+=6){
   const q=i.slice(j,j+6).map(k=>8*k);
   if(q.some(k=>v[k+1]>.1))continue; // vertical signs
   total++;
   if(!(area(...q)>0&&area(...q.slice(3))>0))bad++;
 }
 console.log(name,total,'patches,',bad,'failed');
 if(!total||bad)process.exitCode=1;
}
