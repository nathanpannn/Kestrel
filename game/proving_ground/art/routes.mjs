import fs from 'node:fs';
import {unit as norm,add,mul,Y,PI,cos,sin,mix} from './geometry.mjs';

// Closed, tangent-continuous centreline. Redistribute the samples by road
// distance so even the tightest corner has short, overlapping wall segments.
function loop(knots){
 const raw=[],n=knots.length;
 let length=0;
 for(let i=0;i<=n*90;i++){
   const j=Math.floor(i/90),t=i/90-j;
   const p=[0,1].map(k=>{
     const [a,b,c,d]=[-1,0,1,2].map(h=>knots[(j+h+n)%n][k]);
     return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
   });
   if(i)length+=Math.hypot(p[0]-raw[i-1][0],p[1]-raw[i-1][1]);
   raw.push([...p,length]);
 }
 let j=1;
 const count=4*Math.ceil(length/18);
 return Array.from({length:count},(_,i)=>{
   const d=length*i/count;
   while(raw[j][2]<d)j++;
   const a=raw[j-1],b=raw[j];
   return [0,1].map(k=>mix(a[k],b[k],(d-a[2])/(b[2]-a[2])));
 });
}
// Tangent fillets keep the GP straights straight. Each corner specifies
// its apex radius in metres, bounded by both adjoining segments.
function grandPrix(knots){
 const raw=[];
 for(let i=0;i<knots.length;i++){
   const [x,z,r]=knots[i];
   const direction=([a,b])=>{
     const len=Math.hypot(a-x,b-z);
     return [(a-x)/len,(b-z)/len,len];
   };
   const a=direction(knots[(i+knots.length-1)%knots.length]),b=direction(knots[(i+1)%knots.length]);
   const half=Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1])))/2;
   if(!r||half>PI/2-.001){raw.push([x,z]);continue}
   const d=Math.min(r/Math.tan(half),.48*a[2],.48*b[2]),radius=d*Math.tan(half);
   const k=d/(2*Math.cos(half)**2);
   const cx=x+(a[0]+b[0])*k,cz=z+(a[1]+b[1])*k;
   const start=Math.atan2(z+d*a[1]-cz,x+d*a[0]-cx);
   const angle=(PI-2*half)*Math.sign(a[1]*b[0]-a[0]*b[1]);
   const steps=Math.ceil(Math.abs(angle)*radius);
   for(let j=0;j<=steps;j++){
     const t=start+angle*j/steps;
     raw.push([cx+radius*Math.cos(t),cz+radius*Math.sin(t)]);
   }
 }
 raw.push(raw[0]);
 const distances=[0];
 for(let i=1;i<raw.length;i++)distances.push(distances[i-1]+Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]));
 const length=distances.at(-1),n=4*Math.ceil(length/18);
 let j=1;
 return Array.from({length:n},(_,i)=>{
   const s=length*i/n;
   while(distances[j]<s)j++;
   const t=(s-distances[j-1])/(distances[j]-distances[j-1]);
   return [mix(raw[j-1][0],raw[j][0],t),mix(raw[j-1][1],raw[j][1],t)];
 });
}
const alpine=Array.from({length:560},(_,i)=>{
 const angle=2*PI*i/560;
 return [400*(1-cos(angle)),400*sin(angle)];
});
export const routes={
 // Keep the sea on the outside of the long western straight, then turn
 // inland for a pair of linked sweepers and the return around the village.
 cape:grandPrix([[0,0],[0,518,106],[252,632,90],[415,496,133],[648,575,71],[754,393,92],[585,241,74],[382,288,95],[203,210,65],[257,67,57],[582,-63,125],[493,-304,105],[229,-254,106],[0,-318,134]]),
 // Left-handed start past the timber bridge. Two switchbacks at the north
 // end give way to a wider, quicker return past the lookout.
 ember:grandPrix([[0,0],[0,265,78],[-182,378,58],[-50,552,73],[206,572,84],[206,327,61],[361,327,58],[451,555,96],[635,450,68],[567,186,137],[297,104,93],[140,182,55],[140,-65,61],[383,-114,77],[364,-300,96],[105,-242,60],[0,-155,59]]),
 quay:grandPrix([[0,0],[0,214,45],[152,214,48],[152,340,41],[342,340,47],[342,149,43],[235,149,42],[235,32,38],[411,32,49],[411,-152,66],[290,-152,36],[223,-77,45],[128,-77,33],[128,-214,36],[0,-214,48]]),
 alpine,
 mesa:loop([[0,0],[0,147],[-82,286],[-57,378],[59,403],[190,306],[337,374],[419,315],[392,166],[246,90],[212,-55],[123,-147],[27,-113]]),
 harbour:loop([[0,0],[0,123],[53,183],[188,190],[246,260],[332,244],[386,172],[331,107],[178,88],[132,31],[191,-40],[287,-58],[324,-121],[253,-184],[59,-179],[0,-101]]),
 verde:grandPrix([[0,0],[0,430,66],[110,500,57],[110,640,94],[360,790,164],[660,700,130],[770,465,120],[690,340,66],[505,360,90],[440,195,69],[630,85,112],[670,-155,120],[390,-290,160],[0,-245,124]]),
 sakura:grandPrix([[0,0],[0,250,110],[-150,390,66],[20,535,65],[-65,710,81],[235,795,87],[310,565,55],[470,700,84],[695,560,80],[520,310,119],[285,285,73],[255,140,67],[610,-55,98],[570,-290,85],[290,-155,65],[90,-285,62],[0,-190,81]]),
 marina:grandPrix([[0,0],[0,515,89],[340,515,75],[340,365,57],[160,340,52],[160,200,52],[585,200,72],[680,500,69],[830,460,70],[780,55,85],[420,-30,59],[660,-240,71],[500,-425,85],[335,-290,61],[0,-370,114]])
};
export function roadFrames(path){
  const count=path.length;
  const at=i=>path[(i+count)%count];
  const frames=path.map(([x,z],i)=>{
   const [a,b]=at(i-1),[c,d]=at(i+1),f=norm([c-a,0,d-b]);
   return {p:[x,0,z],f,r:[f[2],0,-f[0]]};
  });
  const point=(i,u,y=0,t=0)=>{
   const {p,f,r}=frames[(i+count)%count];return add(add(p,mul(r,u)),add(mul(Y,y),mul(f,t)));
  };
  return {frames,point};
}
export function writeRoutes(){
 fs.mkdirSync('resources/kestrel/routes',{recursive:true});
 for(const [name,points] of Object.entries(routes)){
  fs.writeFileSync('resources/kestrel/routes/'+name+'.txt',points.map(p=>p.map(x=>x.toFixed(3)).join(' ')).join('\n')+'\n');
 }
}
