import {writeFileSync} from 'node:fs';
import {terrainHeight,rootShade,scree,markGround,outcrops,site,footing} from './terrain.mjs';
import {X,Y,Z,add,mul,sub,unit,cross,lerp,face,grid,beam,obox,box,pipe,tau,sin,cos} from './geometry.mjs';
import {nursery} from './plants.mjs';

// The side structures stand beyond the physical rails. Both spans are
// entirely cosmetic and leave the racing surface and sight line open.
export function ember(ctx){
 const {m,frames,point,clearance,rand,paint,steel,black,concrete,accent,glow,red,glass}=ctx;
 const cedar=m('cedar',[.289,.113,.036,.85]),timber=m('rail timber',[.109,.052,.025,.93]);
 const roof=m('seam roof',[.068,.111,.128,.438,.51]),oxblood=m('vermilion',[.57,.038,.013,.63]);
 const dark=m('oxide',[.263,.019,.009,.72]),cream=m('buttermilk',[.785,.661,.416,.698]);
 const shale=m('shale',[.217,.195,.16,.915]),moss=m('moss',[.137,.146,.059,.96]);
 const reserved=[];
 function reserve([x,,z],radius){reserved.push([x,z,radius])}
 const available=([x,,z],r)=>clearance(x,z)>r+11&&!ctx.reserved(x,z,r)&&
   !reserved.some(([a,b,w])=>(a-x)**2+(b-z)**2<(r+w)**2);
 function local(i,side=1,offset=0){
   const {r,f}=frames[i];
   const p=(x,y,z=0)=>point(i,side*(offset+x),y,z);
   const block=(g,x,y,z,w,h,d)=>obox(g,p(x,y,z),mul(r,w*.5),mul(Y,h*.5),mul(f,d*.5));
   return {p,block,f,r:mul(r,side)};
 }
 const signs=[-1,1];

 // A sixty metre lattice bridge, with a louvred gable, glazed ridge
 // lantern and illuminated ties. Open sides let the sunset stripe the road.
 function redBridge(){
   const plank=(g,x,y,z,w,h,d)=>box(g,[x,y,z],[w,h,d]);
   for(const s of signs){
     const x=s*11.49;
     reserve([x,0,160],32);
     plank(shale,x,.77,160,1.21,1.6,60.3);
     const damp=m('stone damp',[.086,.081,.063,.45,.027]);
     const patina=m('trestle patina',[.082,.095,.08,.491,.46]);
     for(let k=0;k<24;k++){
       const z=131.25+k*2.5,h=.31+.167*cos(k*.92+s);
       plank(damp,x-s*.594,h*.48,z,.11,h,2.49);
       plank(m('bridge moss',[.137,.146,.059,.96]),x-s*.659,h,z+.32,.068,.11,1.6+.58*sin(k));
       for(let j=0;j<3;j++){
         const r=.17+.098*cos(k*3+j);
         scree(j?shale:damp,[x-s*.96,0,z+j*.51],r,r*.69,k+j);
       }
     }
     for(const y of [1.64,2.36,7.25])plank(oxblood,x,y,160,.57,.68,60.4);
     plank(cream,x*.965,2.72,160,.15,.16,60.4);
     beam(roof,[s*13.04,8.1,160],[s*.01,13.44,160],62.6,.32);
     for(let j=0;j<31;j++)
       beam(steel,[s*13.08,8.31,129.6+j*2],[0,13.66,129.6+j*2],.076);
     for(let j=0;j<=10;j++){
       const z=130+j*6;
       plank(j%3?oxblood:dark,x,4.19,z,.62,8.47,.68);
       for(const y of [1.61,6.95])plank(black,x,y,z,.68,.45,.73);
       for(const y of [1.61,6.95]){
         plank(patina,x-s*.361,y,z,.082,.33,.634);
         for(const t of signs)plank(steel,x-s*.407,y,z+.207*t,.084,.112,.11);
       }
       if(j<10){
         for(const t of signs)
           beam(t<0?cedar:oxblood,[x+t*.15,2.55,z+(t<0?6:0)],[x+t*.15,7.21,z+(t<0?0:6)],.273,.362);
         for(let n=0;n<6;n++)plank(n%2?dark:oxblood,x,1.95,z+n+.5,.39,1.62,.966);
       }
       beam(cedar,[x,5.53,z],[s*8.52,8.11,z],.368,.38);
       beam(cedar,[s*12.81,7.84,z],[0,13.17,z],.395,.45);
       if(s>0)continue;
       plank(timber,0,7.87,z,24,.46,.36);
       plank(glow,0,7.63,z,3.84,.082,.401);
       plank(timber,0,10.51,z,.289,5.02,.285);
     }
     const z=160+30*s;
     for(const t of signs){
       const x=11.39*t;
       plank(oxblood,x,4.25,z,1.8,8.5,.92);
       plank(cream,t*10.55,4.48,z+s*.51,.224,7.94,.209);
       plank(shale,x,.82,z,2.01,1.7,1.31);
       beam(cream,[x,5.12,z+s*.49],[t*8.45,7.81,z+s*.49],.28);
       beam(cream,[13.04*t,8.1,z+s*1.3],[0,13.42,z+s*1.3],.266,.31);
       plank(black,x,4.89,z+s*.52,.53,.94,.22);
       plank(glow,x,4.91,z+s*.67,.39,.723,.191);
     }
     for(let j=-20;j<=20;j++){
       const h=13.05-Math.abs(j)*.248;
       plank(j%4?oxblood:dark,j*.606,(h+7.49)*.5,z,.601,h-7.49,.92);
     }
     plank(cream,0,7.61,z+s*.56,22.74,.28,.26);
     plank(timber,0,10.26,z+s*.52,4.48,2.75,.28);
     for(let j=-2;j<=2;j++)plank(cedar,0,10.26+j*.508,z+s*.68,4.49,.245,.335);
     for(const t of signs)plank(cream,2.2*t,10.25,z+s*.75,.167,3.05,.278);
     for(const y of [8.8,11.72])plank(cream,0,y,z+s*.75,4.64,.184,.297);
   }
   plank(roof,0,13.62,160,.7,.38,63.3);
   plank(cream,0,14.49,160,2.86,1.91,4.14);
   plank(glass,0,14.61,160,2.96,.98,4.21);
   plank(roof,0,15.61,160,3.61,.34,4.82);
   pipe(cedar,[0,15.76,160],[0,18.9,160],.115,.04,7);
   plank(red,0,18.82,160,.215,.24,.215);
 }
 redBridge();

 // A narrow-gauge logging train above the north straight. Girder piers
 // straddle the line with no supporting columns in the central span.
 function railway(){
   const {p,block,r,f}=local(171);
   const girder=m('trestle patina',[.107,.245,.214,.564,.38]);
   for(const s of signs){
     block(girder,0,11.61,s*2.23,156,.68,.46);
     block(girder,0,8.82,s*2.23,156,.48,.41);
     block(steel,0,12.32,s*1.17,156,.221,.19);
     for(let i=-13;i<13;i++){
       beam(girder,p(i*6,8.82,s*2.23),p(i*6+3,11.6,s*2.23),.228);
       beam(girder,p(i*6+3,11.6,s*2.23),p(i*6+6,8.82,s*2.23),.228);
     }
     for(const x of [18,39,60,75]){
       const pos=p(x*s,0);
       reserve(pos,7);
       block(shale,s*x,.52,0,4,1.22,9);
       for(const t of signs){
         beam(timber,p(s*x,.76,t*3.68),p(s*x,9.14,t*2.14),.673);
         beam(timber,p(s*x+1.1,.76,t*3.68),p(s*x+1.1,9.14,t*2.14),.673);
         beam(cedar,p(s*x-1,.76,t*3.68),p(s*x-1,9.14,-t*2.14),.49);
         if(x<75)beam(timber,p(s*x,1.24,t*2.66),p(s*(x+8),8.81,t*2.21),.385);
       }
       block(timber,s*x,8.55,0,3.7,.68,6.29);
     }
   }
   for(let i=-74;i<=74;i++)block(timber,i,12.09,0,.46,.24,4.29);
   for(let i=0;i<6;i++){
     const x=11-i*12.14;
     block(black,x,13.48,0,11.94,.47,3.54);
     for(const t of signs)for(const w of [-4.5,-2.61,2.61,4.5]){
       const u=x+w;
       pipe(black,p(u,13.05,1.47*t),p(u,13.05,1.95*t),.728,.728,10,true);
       pipe(steel,p(u,13.05,1.95*t),p(u,13.05,2.05*t),.26,.26,8,true);
     }
     if(i===0){
       block(oxblood,x-3.68,15.42,0,3.81,3.67,3.82);
       block(glass,x-3.68,16.25,0,3.87,1.41,3.88);
       block(black,x-3.68,17.44,0,4.49,.39,4.13);
       pipe(black,p(x-2,15.02),p(x+5.34,15.02),1.51,1.51,14,true);
       for(let j=0;j<4;j++)pipe(accent,p(x-1+j*1.95,15.02),p(x-.84+j*1.95,15.02),1.56,1.56,14);
       pipe(black,p(x+4.27,16.38),p(x+4.27,18.36),.46,.815,10,true);
       block(glow,x+5.44,15.42,0,.25,.79,.79);
     }else{
       // The caboose and the tender bracket the open timber wagons.
       if(i===1||i===5){
         block(i===1?girder:oxblood,x,15,0,11.51,2.78,3.73);
         block(roof,x,16.49,0,11.77,.2,3.85);
         if(i===5)for(let j=-2;j<=2;j++)block(cream,x+j*2,15.36,0,1.24,1.05,3.78);
       }else{
         for(const t of signs)for(let j=-2;j<=2;j++)block(black,x+j*2.54,15.08,t*1.83,.17,2.73,.18);
         for(let j=0;j<3;j++)for(let k=0;k<3;k++){
           const a=x-5.62+rand(0,.48),y=14.23+j*.913,b=(k-1)*1.04;
           pipe((k+j)%2?cedar:timber,p(a,y,b),p(a+10.73,y,b),.529,.492,7,true);
         }
       }
     }
   }
 }
 railway();

 // Chimneys, sawn weatherboards, porches and deep eaves give each family
 // of cottages a recognisable silhouette from the opposite side of a bend.
 function cottage(i,side,offset,style){
   const {p,block,f,r}=local(i,side,offset);
   if(!available(p(0,0),12))return;
   reserve(p(0,0),11);
   const wall=[cedar,dark,timber][style],gable=style===1?cream:cedar;
   const h=(style===0?5.41:3.73)+.29*sin(i*1.23+side);
   block(shale,0,.55,0,11.69,1.34,14.55);
   footing(ctx,m('stone damp',[.086,.081,.063,.45,.027]),
     [p(-5.87,0,-7.3),p(5.87,0,-7.3),p(5.87,0,7.3),p(-5.87,0,7.3)],p(0,0));
   block(wall,0,h*.5+.51,0,11.31,h-1.01,14.22);
   for(let j=0;j<12;j++){
     const top=1.21+j*(h-1.2)/12;
     block(j%4===0?timber:wall,0,top,0,11.44,.088,14.35);
   }
   for(const s of signs){
     beam(style===2?dark:roof,p(0,h+4.86),p(s*6.97,h-.42),16.3,.485);
     const g=(x,y)=>p(x,y,s*7.18);
     face(gable,g(-5.61,h-.12),g(5.61,h-.12),g(0,h+4.58),null,mul(f,s));
     beam(cream,g(-6.7,h-.36),g(0,h+4.77),2,.28);
     beam(cream,g(6.7,h-.36),g(0,h+4.77),2,.28);
     block(cream,0,h+1.52,s*7.19,2.71,2.19,.165);
     block(glass,0,h+1.52,s*7.29,2.33,1.84,.129);
     block(timber,0,h+1.52,s*7.41,.139,1.86,.154);
     block(timber,0,h-.39,s*7.28,11.6,.228,.29);
     for(const t of signs)block(timber,s*5.64,h*.5,t*7.15,.29,h,.32);
   }
   block(black,0,h+4.82,0,.42,.34,16.44);
   block(shale,3.28,h+2.13,3.46,1.44,5.7,1.41);
   block(black,3.28,h+5.04,3.46,1.67,.315,1.65);
   for(let j=-2;j<=2;j++){
     const z=j*2.53;
     block(cream,-5.78,j?2.57:2.13,z,.195,j?1.91:2.71,1.77);
     block(j===0?dark:j===style?glow:glass,-5.908,j?2.57:2.13,z,.13,j?1.57:2.49,1.41);
     if(j)block(timber,-6.01,2.57,z,.161,1.8,.114);
   }
   block(cedar,-6.73,.68,0,2.33,.388,13.49);
   for(const z of [-6.41,-1.39,1.39,6.41]){
     block(timber,-7.67,1.996,z,.216,3.77,.215);
     beam(cedar,p(-7.63,2.75,z),p(-5.08,4.37,z),.189);
   }
   beam(roof,p(-8.52,3.59),p(-5.42,4.56),14.14,.184);
   for(let j=0;j<4;j++)block(shale,-8.13-j*.475,.71-j*.19,0,.56,.281,2.42);
 }
 for(const [i,s,u,k] of [[61,1,28,1],[65,1,51,0],[90,-1,34,2],[111,-1,26,0],[121,-1,42,1],
   [229,1,30,0],[235,1,33,1],[248,1,41,2],[320,-1,32,2],[366,-1,27,0],[401,-1,44,1],
   [452,-1,36,2],[462,-1,46,1],[465,-1,29,0],[474,-1,33,1],[481,-1,60,1],
   [592,1,29,2],[666,1,35,0],[686,1,28,1],[698,1,38,2]])cottage(i,s,u,k);

 function lookout(i,side){
   const {p,block}=local(i,side,30);
   const h=28;
   reserve(p(0,0),9);
   for(const s of signs)for(const t of signs){
     const corner=y=>p(s*(5.51-.078*y),y,t*(5.51-.078*y));
     block(concrete,s*5.51,.53,t*5.51,1.68,1.27,1.68);
     beam(cedar,corner(.48),corner(h),.568);
     for(let y=0;y<h;y+=7){
       const a=corner(y+.6),b=corner(y+7);
       const c=p(s*(5.51-.078*(y+7)),y+7,-t*(5.51-.078*(y+7)));
       beam(timber,a,c,.231);
       beam(cedar,b,c,.32);
       beam(timber,a,p(-s*(5.51-.078*(y+7)),y+7,t*(5.51-.078*(y+7))),.242);
       if(t<0)beam(cedar,p((y%2?1:-1)*3.81*s,y),p((y%2?-1:1)*3.81*s,y+7),1.53,.257);
     }
     block(cream,4.56*s,h+.84,t*4.56,.15,1.45,.15);
   }
   block(cedar,0,h,0,9.77,.56,9.77);
   block(oxblood,0,h+.92,0,6.61,1.61,6.61);
   block(glass,0,h+2.7,0,6.61,2.07,6.61);
   for(const s of signs){
     block(cream,0,h+1.59,s*4.56,9.4,.156,.157);
     block(cream,s*4.56,h+1.59,0,.157,.156,9.4);
     for(let j=-2;j<=2;j++){
       block(cream,s*3.32,h+2.69,j*1.62,.13,2.22,.158);
       block(cream,j*1.62,h+2.69,s*3.32,.158,2.22,.13);
     }
   }
   pipe(roof,p(0,h+3.75),p(0,h+6.14),5.62,.28,8,true);
   pipe(steel,p(0,h+5.97),p(0,h+11),.15,.061,6);
   block(red,0,h+11,0,.31,.42,.33);
 }
 lookout(309,-1);
 lookout(646,-1);

 // Keep the mountains in two continuous bands with different scales of
 // erosion. Pale airborne haze separates the far knife edges from the hills.
 const floor=m('floor',[.154,.126,.048,.97]);
 grid(floor,46,46,(u,v)=>[230+(u-.5)*1900,-.004,140+(v-.5)*1900],Y);
 for(let layer=0;layer<2;layer++){
   // Cooler foot and higher value on the distant band. Use absolute
   // height, so a low saddle cannot form a bright line at the horizon.
   const colors=layer?[[.142,.133,.157],[.174,.157,.182],[.213,.19,.205],
     [.249,.227,.236],[.294,.268,.263],[.348,.31,.289]]:
     [[.065,.072,.046],[.082,.099,.062],[.098,.112,.078],
     [.129,.116,.091],[.157,.122,.097],[.189,.143,.11]];
   const cliff=colors.map((c,i)=>m('ridge ember '+layer+'_'+i,[...c,.973]));
   const n=323,steps=7;
   const shape=(j,k)=>{
     const a=j*tau/n,v=k/steps;
     const tooth=t=>Math.abs(Math.sin(t));
     const crest=1.25-.33*tooth(a*5+layer)-.255*tooth(a*13-layer)-.12*tooth(a*33)-.067*tooth(a*87+1);
     const cut=sin(a*17-v*3+layer)*sin(a*44+v*6)+.39*cos(a*114-v*2);
     const radius=676+layer*317+v*186+(38+v*9)*cut+21*cos(9*a);
     const height=-10+v*(layer?375:169)*crest+v*15*cut;
     return [230+radius*cos(a),height,140+radius*sin(a)];
   };
   const lines=Array.from({length:n},(_,j)=>Array.from({length:steps+1},(_,k)=>shape(j,k)));
   for(let j=0;j<n;j++)for(let k=0;k<steps;k++){
     const a=lines[j],b=lines[(j+1)%n];
     const height=(a[k][1]+a[k+1][1]+b[k][1]+b[k+1][1])*.25;
     const cut=sin(j*tau/n*17-k/steps*3+layer)*sin(j*tau/n*44+k/steps*6);
     const tier=Math.max(0,Math.min(5,Math.floor(height/(layer?57:24)+.56*cut)));
     face(cliff[tier],a[k],b[k],b[k+1],a[k+1],Y);
   }
 }
 const finish=markGround(ctx,[moss,shale,concrete]),talus=[];
 const seam=m('shale seam',[.084,.072,.052,.96]);
 // Rounded mounds and splintered cuts break up level turf at the verge.
 for(let i=22;i<frames.length-17;i+=3){
   for(const s of signs){
     const center=point(i,s*rand(19,74),-.33);
     const [x,,z]=center;
     const radius=Math.min(clearance(x,z)-11.6,rand(17,36));
     if(radius<8||!available(center,radius*.69))continue;
     const stone=i%6===1,high=radius*rand(.165,.491);
     const rim=(a,r,y)=>add(center,[cos(a)*r*radius,y*high,sin(a)*r*radius]);
     const strata=(a,k)=>rim(a,[1,.71,.45,.134][k]*(.903+.09*sin(a*3+i)),[0,.541,.871,1][k]*(.963+.067*cos(a*2-i)));
     for(let j=0;j<8;j++){
       const a=j*tau/8,b=(j+1)*tau/8;
       for(let k=0;k<3;k++){
         const growth=sin(.07*x+.28*z+2*a)+.47*cos(.18*x-.09*z-4*a+k);
         const g=!stone||k===2?moss:j%3===0?concrete:k===1&&growth>.56?moss:shale;
         const u=strata(a,k),v=strata(b,k),w=strata(b,k+1),t=strata(a,k+1);
         face(g,u,v,w,t,Y);
         if(stone&&k===0&&clearance(u[0],u[2])<39){
           // Follow both triangles across the actual ledge diagonal.
           const strip=(l,r,f)=>add(lerp(l,r,f),[0,.018,0]);
           const lip=(l,r)=>strip(l,r,.95),toe=(l,r)=>strip(l,r,.91);
           face(seam,toe(u,t),toe(u,w),lip(u,w),lip(u,t),Y);
           face(seam,toe(u,w),toe(v,w),lip(v,w),lip(u,w),Y);
           talus.push(lerp(u,v,.44+.2*cos(i+j)));
         }
       }
       face(moss,strata(a,3),strata(b,3),rim(0,0,1),null,Y);
     }
   }
 }

 finish();
 outcrops(ctx);
 ctx.height=terrainHeight(ctx.support);
 for(const [i,[x,,z]] of talus.entries()){
   const y=ctx.height(x,z);
   if(y>.32||clearance(x,z)<12||ctx.reserved(x,z,1))continue;
     const land=site(ctx,[x,y,z]);
     const r=(.29+.17*sin(1.71*x+.34*z))*(.86+.31*land.rock);
   scree(i%4?shale:seam,[x,y,z],r,r*.74,i);
 }
 const report=process.env.KESTREL_SUPPORT_FILE;
 if(report)ctx.patches=[];
 // Reuse the blossom atlas for the maple crowns, with warm leaf clusters
 // on the outer boughs and darker patches inside each canopy.
 const palette={'cherry dawn':[1,.314,.019],'cherry snow':[1,.69,.061],'cherry rose':[.867,.111,.023]};
 const grove=nursery({...ctx,m:(name,mat)=>palette[name]?
   m(name.replace('cherry','maple'),[...palette[name],.89,0,0,512]):m(name,mat)});
 const fir=m('spruce',[.019,.075,.047,.93]),firSun=m('spruce tips',[.041,.113,.074,.91]);
 function spruce(root,h){
   const lean=.043*sin(.37*root[0]+.21*root[2]);
   const at=y=>add(root,[h*y*lean,h*y*(1+lean*2.48),h*y*.019*cos(root[2])]);
   pipe(timber,root,at(.62),h*.017,h*.01,5);
   for(let j=0;j<4;j++){
     const v=.168+.173*j+lean*(.4+.16*j);
     const r=h*rand(.153,.186)*(1.08-.19*j+lean);
     const rim=k=>{
       const a=k*tau/7+j*.68+root[0],w=r*(1+.15*sin(3*a+j));
       return add(at(v),[w*cos(a),r*.19*cos(a*2.0+root[2]),w*sin(a)]);
     };
     for(let k=0;k<7;k++)face(j<2?fir:firSun,rim(k),rim(k+1),at(v+.362),null,sub(rim(k),at(v)));
   }
 }
 for(let i=21;i<frames.length-15;i+=4){
   for(const s of signs){
     for(let j=0;j<4;j++){
       const p=point(i,s*rand(10.8,15.2),.015,rand(-4.4,4.4));
       p[1]+=ctx.height(p[0],p[2]);
       if(available(p,0))grove.tuft(p,rand(.32,.95),rand(.75,2.23),j%2);
     }
     for(let j=0;j<3;j++){
       const close=j===0;
       const p=point(i,s*rand(...[[16,25],[26,47],[48,92]][j]),-.065,rand(-5.7,5.7));
       const pine=rand(0,1)<.21+.19*j;
       const h=rand(7,12.6)*(pine?1.6:1)*(1+j*.21);
       if(!available(p,h*(pine?.19:.66)))continue;
       p[1]+=ctx.height(p[0],p[2]);
       if(close)rootShade(ctx,p,Math.min(2.35,.136*h));
       const land=site(ctx,p);
       const age=.78+.24*land.growth+.083*land.room-.051*land.wind;
       if(pine)spruce(p,h*age);
       else grove.broad(p,h*age,true,close);
     }
   }
 }
 if(report)writeFileSync(report,JSON.stringify({faces:ctx.support,patches:ctx.patches}));
}
