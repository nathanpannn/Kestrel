// Mesh authoring utilities. Spartan owns render submission, PBR, physics and lighting.
import {mkdirSync,writeFileSync} from 'node:fs';
export const {sin,cos,abs,sqrt,pow,max,min,exp,PI}=Math, tau=2*PI;
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1], O=[0,0,0];
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], sub=(a,b)=>add(a,mul(b,-1));
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
export const unit=a=>dot(a,a)>1e-19?mul(a,1/sqrt(dot(a,a))):Y;
export const mix=(a,b,t)=>a+(b-a)*t, lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
export const sat=t=>min(1,max(0,t)), smooth=t=>sat(t)**2*(3-2*sat(t));
export function curve(points,x){
 let i=0;
 while(i<points.length-2 && x>points[i+1][0])i++;
 const a=points[max(0,i-1)],b=points[i],c=points[i+1],d=points[min(i+2,points.length-1)];
 const h=c[0]-b[0], f=sat((x-b[0])/h);
 return mix(b[1],c[1],smooth(f))+h*f*(1-f)*((1-f)*(c[1]-a[1])/(c[0]-a[0])-f*(d[1]-b[1])/(d[0]-b[0]));
}
let seed=41735;
export function seedForest(value){seed=value}
export function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export class Pack {
 groups=new Map();
 part(name,mat,origin=O,range=0){
  if(this.groups.has(name))return this.groups.get(name);
  const g={name,mat,origin,range,v:[],i:[]};
  this.groups.set(name,g); return g;
 }
 save(file){
  const groups=[...this.groups.values()].filter(g=>g.i.length);
  let size=8,triangles=0;
  for(const g of groups) {size+=84+4*(g.v.length+g.i.length);triangles+=g.i.length/3}
  const b=Buffer.alloc(size);
  let p=0;
  const u=n=>{b.writeUInt32LE(n,p);p+=4};
  const f=n=>{if(!Number.isFinite(n))throw Error('Nonfinite mesh value');b.writeFloatLE(n,p);p+=4};
  u(0x314d534b);u(groups.length);
  for(const g of groups){
   const [r,green,blue,rough=.5,metal=0,emit=0,style=0]=g.mat;
   if(g.name.length>31 || g.i.length%3 || g.v.length%8)throw Error(g.name);
   b.write(g.name,p);p+=32;
   [style,g.v.length/8,g.i.length,g.range].forEach(u);
   [...g.origin,r,green,blue,rough,metal,emit].forEach(f);
   g.v.forEach(f);g.i.forEach(u);
  }
  if(size!==p)throw Error('Bad size');
  mkdirSync('resources/kestrel/meshes',{recursive:true});
  writeFileSync('resources/kestrel/meshes/'+file+'.ksm',b);
  console.log(file,groups.length,'groups',triangles,'triangles',size,'bytes');
 }
}
function vert(g,p,n,u,v){
 const base=g.v.length/8;
 g.v.push(p[0]-g.origin[0],p[1]-g.origin[1],p[2]-g.origin[2],...n,u,v);
 return base;
}
export function face(g,a,b,c,d,hint=1){
 let n=unit(cross(sub(b,a),sub(c,a)));
 const flip=Array.isArray(hint)?dot(hint,n)<0:hint<0;
 if(flip)n=mul(n,-1);
 const j=vert(g,a,n,0,0);vert(g,b,n,1,0);vert(g,c,n,1,1);
 if(flip)g.i.push(j,j+2,j+1);else g.i.push(j,j+1,j+2);
 if(d){vert(g,d,n,0,1);if(flip)g.i.push(j,j+3,j+2);else g.i.push(j,j+2,j+3)}
}
export function grid(g,n,m,fn,hint=1){
 const points=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)points.push(fn(i/n,j/m,i,j));
 const a=(i,j)=>points[max(0,min(m,j))*(n+1)+max(0,min(n,i))];
 const normal=(i,j)=>unit(cross(sub(a(i+1,j),a(i-1,j)),sub(a(i,j+1),a(i,j-1))));
 const s=Array.isArray(hint)?(dot(hint,normal(n>>1,m>>1))<0?-1:1):hint;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const k=vert(g,a(i,j),mul(normal(i,j),s),i/n,j/m);
  if(i && j){
   if(s<0)g.i.push(k-n-2,k,k-n-1,k-n-2,k-1,k);
   else g.i.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
 }
}
export function obox(g,c,x,y,z){
 const p=(a,b,d)=>add(add(c,mul(x,a)),add(mul(y,b),mul(z,d)));
 for(const s of [-1,1]){
  face(g,p(s,-1,-1),p(s,1,-1),p(s,1,1),p(s,-1,1),mul(x,s));
  face(g,p(-1,s,-1),p(1,s,-1),p(1,s,1),p(-1,s,1),mul(y,s));
  face(g,p(-1,-1,s),p(1,-1,s),p(1,1,s),p(-1,1,s),mul(z,s));
 }
}
export function box(g,c,[w,h,l],tilt=0){
 obox(g,c,[w/2,0,0],[0,h/2*cos(tilt),h/2*sin(tilt)],[0,-l/2*sin(tilt),l/2*cos(tilt)]);
}
export function beam(g,a,b,w,h=w,up=Y){
 const z=unit(sub(b,a)),x=unit(cross(abs(dot(z,up))>.98?X:up,z)),y=cross(z,x);
 obox(g,lerp(a,b,.5),mul(x,w/2),mul(y,h/2),mul(sub(b,a),.5));
}
export function pipe(g,a,b,r,r2=r,N=10,caps=false){
 const z=unit(sub(b,a)),x=unit(cross(abs(z[1])<.96?Y:X,z)),y=cross(z,x);
 const radial=u=>add(mul(x,cos(tau*u)),mul(y,sin(tau*u)));
 const p=(u,v)=>add(lerp(a,b,v),mul(radial(u),mix(r,r2,v)));
 grid(g,N,1,p,1);
 if(caps)for(let i=0;i<N;i++){
  face(g,a,p(i/N,0),p((i+1)/N,0),null,-1);
  face(g,b,p(i/N,1),p((i+1)/N,1),null);
 }
}
export function line(g,pts,r,N=7){
 for(let j=1;j<pts.length;j++)pipe(g,pts[j-1],pts[j],r,r,N);
}
export function ellipsoid(g,c,[rx,ry,rz],N=20,M=10){
 grid(g,N,M,(u,v)=>{
  let t=tau*u, p=(v-.5)*(PI-.001);
  return add(c,[rx*cos(t)*cos(p),ry*sin(p),rz*sin(t)*cos(p)]);
 },-1);
}
// Contour swept around an axis. Coordinates are [axial offset, radius].
export function lathe(g,c,axis,pts,n=52){
 const ax=unit(axis),x=unit(cross(abs(ax[1])<.9?Y:X,ax)),y=cross(ax,x);
 for(let j=0;j<pts.length-1;j++){
  grid(g,n,1,(u,v,i,k)=>{
   const [s,r]=pts[j+k];
   return add(add(c,mul(ax,s)),add(mul(x,r*cos(u*tau)),mul(y,r*sin(u*tau))));
  });
 }
}
export function torus(g,c,axis,R,r,N=48,M=12){
 const z=unit(axis),x=unit(cross(abs(z[1])<.98?Y:X,z)),y=cross(z,x);
 grid(g,N,M,(u,v)=>add(add(c,mul(z,r*sin(v*tau))),mul(add(mul(x,cos(u*tau)),mul(y,sin(u*tau))),R+r*cos(v*tau))));
}
