// Offline botanical atlas. Each quadrant grows from its lower centre.
// Coordinates use the same UV origin on both renderers.
import {writeFileSync,mkdirSync} from 'node:fs';
import {sin,cos,tau,PI} from './geometry.mjs';
const side=1024;
let seed=479261;
const rnd=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function atlas(){
 const pixels=Buffer.alloc(side*side*4);
 for(let tile=0;tile<4;tile++){
   const ox=(tile%2)*512,oy=(tile>>1)*512;
   function oval(x,y,a,w,h,r,g,b){
     const c=cos(a),s=sin(a),u=Math.abs(c*w)+Math.abs(s*h),v=Math.abs(s*w)+Math.abs(c*h);
     for(let j=Math.max(5,Math.floor(y-v));j<=Math.min(506,y+v);j++)
     for(let i=Math.max(5,Math.floor(x-u));i<=Math.min(506,x+u);i++){
       const f=((i-x)*c+(j-y)*s)/w,l=((j-y)*c-(i-x)*s)/h;
       if(f*f+l*l>1)continue;
       const k=4*((j+oy)*side+i+ox),d=.92+.16*l+.11*f-.055*Math.abs(f);
       pixels[k]=Math.min(255,r*d);pixels[k+1]=Math.min(255,g*d);pixels[k+2]=Math.min(255,b*d);pixels[k+3]=255;
     }
   }
   function twig(x,y,X,Y,w,tone){
     const a=Math.atan2(Y-y,X-x);
     oval((x+X)*.5,(y+Y)*.5,a,Math.hypot(Y-y,X-x)*.57,w,tone,tone*.73,tone*.61);
   }
   if(tile<=1){
     // Pigment changes within each spray, with darker flower hearts and
     // sunlit petal margins. Small gaps survive even inside dense clusters.
     const pink=tile===0;
     function tuft(x,y,v){
       for(let i=0;i<(pink?29:39);i++){
         const a=rnd(0,tau),t=Math.sqrt(rnd()),u=x+cos(a)*t*29,b=y+sin(a)*t*25;
         const q=v*rnd(.74,1.12)*(.89+b/2290);
         if(!pink || i<6){
           const l=rnd(6,15);
           oval(u,b,a+rnd(-.88,.88),l,.36*l,122*q,175*q,67*q);
         }else{
           const r=rnd(2.1,5.16),f=rnd(.62,.951);
           for(let j=0;j<5;j++){
             const p=a+tau*j/5;
             oval(u+r*cos(p),b+r*sin(p),p,r*1.22,r*.86,266*q,250*q*f,254*q*(f+.06));
           }
           oval(u,b,a,r*.61,r*.61,210*q,96*q,100*q);
         }
       }
     }
     const tips=[];
     for(let row=0;row<4;row++){
       const x=256+rnd(-18,18),y=52+row*61;
       twig(256,4,x,y+45,5-row*.65,74);
       for(let i=-3;i<=3;i++){
         const t=i/3,heading=PI*.5-t*(1.15-row*.14)+rnd(-.21,.21);
         const len=(187+row*11)*rnd(.76,1.18);
         const bend=rnd(-32,32),joint=p=>[x+cos(heading)*len*p+bend*p*(1-p),y+sin(heading)*len*p];
         for(let j=0;j<5;j++){
           const [X,Y]=joint((j+1)/5);
           twig(...joint(j/5),X,Y,3.5-j*.58,72+row*8);
           if(j===0)continue;
           for(let k of [-1,1]){
             const a=heading+k*rnd(.53,1.22),r=rnd(15,51);
             const u=X+r*cos(a),v=Y+r*sin(a);
             twig(X,Y,u,v,1.3,81);
             if(rnd()>.124)tips.push([u,v,rnd(.72,.94)+.032*row-.073*(j<3)]);
           }
         }
       }
     }
     for(const [u,v,t] of tips.sort((a,b)=>a[2]-b[2]))tuft(u,v,t);
   }else if(tile===2){
     // Arching feather palm. The stem narrows toward the tip.
     for(let i=0;i<102;i++){
       const v=i/102,y=21+456*v,x=256+12*sin(v*4);
       twig(x,y-24,x,y+13,6-4*v,151);
       for(const s of [-1,1]){
         if(rnd()<.052)continue;
         const w=rnd(.69,1.08)*206*(.48+.62*sin(PI*Math.pow(v,.74)))*(1-.32*v);
         const l=rnd(33,119)*(1-.78*v),q=rnd(.63,1.09);
         for(let k=0;k<4;k++){
           const t=(k+.5)/4,dy=l-116*t*(1-v);
           oval(x+s*w*t,y+l*t-58*t*t*(1-v),Math.atan2(dy,s*w),Math.hypot(w,dy)*.148,(1-t*.74)*5,123*q,169*q,66*q);
         }
       }
     }
   }else{
     // Banks of narrow tufted grasses and seed heads.
     for(let j=0;j<310;j++){
       const x=rnd(91,421),w=rnd(-121,121),h=rnd(109,468)*(1-Math.abs(x-256)/580),c=rnd(.53,1);
       for(let i=0;i<6;i++){
         const t=(i+.5)/6,dx=2*w*t,dy=h*(1.14-.28*t);
         oval(x+w*t*t,h*t*(1.14-.14*t),Math.atan2(dy,dx),Math.hypot(dx,dy)*.108,4.2-3.5*t,189*c,204*c,107*c);
       }
       if(j%11===0)oval(x+w,h,Math.atan2(h,2*w),26,4,237,218,142);
     }
   }
 }
 return pixels;
}
function reduce(src,n){
 const dst=Buffer.alloc(n*n);
 for(let j=0;j<n;j+=2)for(let i=0;i<n;i+=2){
   const k=4*(i+j*n),o=2*i+j*n;
   let w=0;
   const offsets=[k,k+4,k+4*n,k+4*n+4];
   for(const a of offsets)w+=src[a+3];
   for(let q=0;q<3;q++){
     let value=0;
     for(const a of offsets)value+=src[a+q]**2*src[a+3];
     dst[o+q]=Math.round(Math.sqrt(value/Math.max(1,w)));
   }
   dst[o+3]=Math.min(255,Math.round(w*(n>128?.263:n>32?.273:.255)));
 }
 return dst;
}
function bleed(buf,n){
 for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
   const i=(x+y*n)*4;
   if(buf[i+3])continue;
   for(const d of [-4,4,-n*4,n*4]){
     if(!buf[i+d+3])continue;
     for(let q=0;q<3;q++)buf[i+q]=buf[i+d+q];
     break;
   }
 }
}
export function bakeFoliage(){
 seed=479261;
 const mips=[atlas()];
 for(let n=side;n>=2;n/=2){
   const src=mips.at(-1);
   mips.push(reduce(src,n));
   bleed(src,n);
 }
 mkdirSync('resources/kestrel/meshes',{recursive:true});
 writeFileSync('resources/kestrel/meshes/foliage.rgba',Buffer.concat(mips));
}
