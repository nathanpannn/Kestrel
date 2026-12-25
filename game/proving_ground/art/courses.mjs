import {nursery} from './plants.mjs';
import fs from 'node:fs';
import {venues,buildVenue} from './circuit.mjs';
import {routes} from './routes.mjs';
import {Pack,X,Y,Z,O,add,mul,unit as norm,sub,lerp,box,beam,pipe,face,grid,mix,random,seedForest,PI,tau,cos,sin,min,max} from './geometry.mjs';

export function bakeCourses({header,player,traffic,entity,physics,xyz,unit,yaw,ground,label}){
 for(const name of Object.keys(routes)){
  const port=name==='harbour',path=routes[name],count=path.length,world=new Pack();
  const alpine=name==='alpine',gp=['verde','sakura','marina','quay'].includes(name),night=name==='marina';
  const venue=venues[name];
  const m=(key,material)=>world.part(key,material);
  seedForest(venue.seed);
  const rand=(a,b)=>mix(a,b,random());
  const road=m('track',[.081,.093,.105,.805,0,0,32]),rubber=m('tire line',[.035,.041,.044,.91]);
  const paint=m('white line',[.81,.82,.77,.58,.03,0,16]),black=m('graphite',[.044,.053,.069,.6,.27]);
  const accent=m('kerb',[...venue.color,.43]),sand=m('stone',[.48,.293,.152,.91]);
  const steel=m('zinc',[.228,.247,.263,.39,.64]),concrete=m('plinth',[.33,.341,.359,.87]),glass=m('glass',[.018,.048,.084,.168,.52]);
  const glow=m('lamps',[.96,.764,.543,.19,0,4,64]),neon=m('guide',(port||night)?[.015,.68,1,.15,0,3.1,64]:[1,.324,.054,.23,0,.54,64]);
  const red=m('beacons',[1,.037,.014,.2,0,2.45,64]);
  const at=i=>path[(i+count)%count];
  const frames=path.map(([x,z],i)=>{
   const [a,b]=at(i-1),[c,d]=at(i+1),f=norm([c-a,0,d-b]);
   return {p:[x,0,z],f,r:[f[2],0,-f[0]]};
  });
  const point=(i,u,y=0,t=0)=>{
   const {p,f,r}=frames[(i+count)%count];return add(add(p,mul(r,u)),add(mul(Y,y),mul(f,t)));
  };
  const strip=(group,i,a,b,y)=>face(group,point(i,a,y),point(i,b,y),point(i+1,b,y),point(i+1,a,y),Y);
  const file=alpine?'kestrel':'kestrel_'+name;
  let xml=header.replace('name="kestrel"','name="'+file+'"').replace('Kestrel proving ground',venue.title);
  xml+=entity(name,'0 0 0',unit,'',770121)+player;
  if(alpine)xml+=traffic;
  xml+=ground('track_base',gp||alpine?330:170,-.51,130,1900,1,1900,port||night||name==='quay'?'gravel':'dirt',true);
  const ice=m('ice',[.31,.48,.61,.18,.12]),snow=m('snow',[.87,.91,.97,.79]);
  const length=2*PI*400;
  // Surface and guard rails share a sample frame. The only horizontal
  // collision plane is the continuous track base below the painted ribbon.
  for(let i=0;i<count;i++){
   const station=(i+.5)*length/count;
   if(alpine&&station>=780&&station<1020){
     strip(ice,i,-9.96,4,.009);strip(snow,i,4,9.96,.009);
   }else strip(road,i,-9.96,9.96,.009);
   if(!gp&&i%3===0)strip(paint,i,-.061,.061,.018);
   for(const side of [-1,1]){
    strip(paint,i,side*7.79,side*7.95,.02);
    for(const dir of [-1,1]){
     const r=side*3.45+dir*.78;
     strip(rubber,i,r-.045,r+.045,.012);
    }
    for(let j=0;j<2;j++){
     const p=(w,d)=>lerp(point(i,side*w,.035),point(i+1,side*w,.035),d*.5);
     face(j?paint:accent,p(8,j),p(8.87,j),p(8.87,j+1),p(8,j+1),Y);
    }
    const v=(j,y,r=9.93)=>point(i+j,side*r,y);
    const a=v(0,.491),b=v(1,.491),delta=sub(b,a),len=Math.hypot(...delta);
    beam(i%8<2?accent:concrete,a,b,.512,.994);
    beam(black,v(0,1.005),v(1,1.005),.528,.057);
    beam(port||night?neon:paint,v(0,.725,9.666),v(1,.725,9.666),.031,.059);
    box(i%4===0?red:steel,v(0,1.062),[.161,.092,.14]);
    xml+=entity('guardrail',xyz(...lerp(a,b,.5)),xyz(.526,1.34,len+.29),physics(),undefined,yaw(Math.atan2(delta[0],delta[2])));
    if(port||night){
     if(i%2===0)beam(black,v(0,.95),v(0,2.725),.082);
     for(const h of [1.35,2.04,2.68])beam(steel,v(0,h),v(1,h),.017);
    }
    if(i%(night?7:port?9:19)===0){
     const x=v(0,7.17,10.62),tip=v(0,7.7,7.31);
     pipe(steel,v(0,0,10.62),x,.139,.082,10);
     beam(steel,x,tip,.135);beam(glow,tip,v(0,7.56,8.37),.37,.138);
     if(port||(night&&i%21===0))xml+=entity('lamp',xyz(...tip),unit,'<light flags="0" light_type="2" intensity_photometric="48000" range="32" angle="1.17" color_r=".91" color_g=".92" color_b="1"/>\n',undefined,xyz(Math.SQRT1_2,0,0,Math.SQRT1_2));
    }
    const curve=frames[(i+3)%count].f[0]*frames[i].f[2]-frames[(i+3)%count].f[2]*frames[i].f[0];
    if(i%3===0 && side*curve<-.19){
     beam(black,v(0,1),v(0,2.39),.077);
     beam(black,v(0,1.49),v(0,2.53),1.04,.17,frames[i].f);
     for(const h of [-1,1])beam(port||night?neon:glow,point(i,side*10.14,2+h*.373,-.136),point(i,side*9.67,2,-.136),.125,.111,Z);
    }
   }
  }
  // Checkered line and a suspended illuminated start bridge.
  for(let j=0;j<40;j++)for(let k=0;k<3;k++)
    box((k+j)%2?paint:black,[j*.4-7.8,.026,5.6+k*.4],[.399,.012,.399]);
  for(const side of [-1,1]){
   box(steel,[side*10.6,3.58,6],[.404,7.16,.5]);
   for(let k=0;k<5;k++){
    box(neon,[side*10.61,1.42+k*.67,5.73],[.41,.234,.12]);
    box(glow,[side*(5.3+k*.695),5.239,5.74],[.482,.096,.19]);
   }
  }
  box(black,[0,6.31,6],[21.51,1.95,.625]);
  box(neon,[0,5.35,5.62],[21.51,.082,.2]);
  xml+=label('circuit',0,6,5.65,venue.title.toUpperCase(),.99);
  const clearance=(x,z)=>Math.sqrt(Math.min(...path.map(([a,b])=>(a-x)**2+(b-z)**2)));
  if(alpine||gp){
    buildVenue({name,venue,world,m,frames,point,count,clearance,rand,paint,accent,black,concrete,steel,glass,red,neon,glow});
  }else if(!port){
   // Sandstone tables, eroded ledges, rock gardens and the desert floor.
   const strata=[[.298,.088,.039],[.445,.141,.056],[.562,.228,.1],[.713,.376,.17],[.403,.126,.047]].map((c,j)=>m('ridge'+j,[...c,.95]));
   const bush=m('juniper',[.16,.214,.081,.84]),stem=m('cacti',[.064,.152,.067,.76]);
   box(sand,[160,-.101,135],[1830,.19,1820]);
   for(let j=0;j<420;j++){
     const x=rand(-478,811),z=rand(-548,789),d=clearance(x,z);
     if(d<31||Math.hypot(x-59,z-211)<76||Math.hypot(x-494,z+44)<92)continue;
     const r=min((d-17)*.56,rand(17,89)),h=r*rand(.67,2.13),phase=rand(0,6);
     const pts=Array.from({length:13},(_,n)=>{const a=n*tau/13,w=rand(.74,1.12);return [cos(a)*w,sin(a)*w]});
     let before;
     for(const [k,[height,width]] of [[-.08,1.3],[.27,.87],[.36,.602],[.41,.611],[.54,.492],[.565,.517],[.74,.469],[.765,.392],[.95,.35],[1,.305]].entries()){
       const row=pts.map(([a,b],n)=>[x+a*r*width+.103*h*height*cos(phase),h*(height+.016*sin(3*n+phase)),z+b*r*width+.125*height*r]);
       for(let t=0;t<13;t++){
         const l=(t+1)%13;
         if(before)face(strata[[0,3,2,1,0,3,1,4,1,2][k]],before[t],row[t],row[l],before[l]);
         if(k===9)face(strata[3],row[t],row[l],[x+.103*h*cos(phase),h,z+.125*r],null,Y);
       }
       before=row;
     }
   }
   const plants=nursery({m,rand});
   // A sandstone arch and eroded spurs frame the first sweeper.
   const stoneBridge=(x,z,scale,phase)=>{
     let last;
     for(let i=0;i<=52;i++){
       const a=i*PI/52,span=scale*cos(a),e=sin(a);
       const w=scale*(.147+.23*(1-e)+.023*cos(16*a));
       const h=scale*(.94*e-.04)+sin(a*12)*1.2;
       const ring=Array.from({length:12},(_,k)=>{
         const t=tau*k/12,r=w*rand(.89,1.08);
         const u=span+r*cos(t)*cos(a),v=r*1.37*sin(t);
         return [x+u*cos(phase)-v*sin(phase),h+e*r*cos(t),z+v*cos(phase)+u*sin(phase)];
       });
       if(last)for(let k=0;k<12;k++){
         const l=(k+1)%12;
         face(strata[k<3||k>8?3:k===4||k===8?1:0],last[k],ring[k],ring[l],last[l],sub(ring[k],[x+span*cos(phase),h,z+span*sin(phase)]));
       }
       last=ring;
     }
   };
   stoneBridge(59,211,37,-.23);
   stoneBridge(494,-44,51,.87);
   for(let i=0;i<count*5;i++){
    const p=point(i%count,(random()<.5?1:-1)*rand(11.9,38),-.05,rand(-2,2));
    if(clearance(p[0],p[2])<11.4)continue;
    const h=rand(1.91,4.2);
    if(i%9===0){
     pipe(stem,p,add(p,[0,h,0]),.191,.116,9,true);
     for(const side of [-1,1]){
      const a=add(p,[0,h*rand(.3,.55),0]),b=add(a,[side*.57,.098,0]);
      pipe(stem,a,b,.105,.1,8);pipe(stem,b,add(b,[0,h*.3,0]),.11,.075,7,true);
     }
    }else if(i%3){
     plants.tuft(p,h*.36,h*.75,i%4?1:0);
     if(i%5===0)for(let j=0;j<11;j++){
       const angle=j*2.4,w=rand(.27,.83);
       const b=add(p,[cos(angle)*w,rand(.4,1.26),sin(angle)*w]);
       const d=[-sin(angle)*.115,0,cos(angle)*.115];
       face(bush,add(p,d),sub(p,d),b,null,Y);
     }
    }else{
     const y=rand(.29,.72),a=rand(0,tau);
     let last;
     const band=Array.from({length:8},(_,j)=>rand(.7,1.19));
     for(let k=0;k<3;k++){
       const ring=band.map((v,j)=>{
         const t=a+j*tau/8,w=h*v*[.32,.29,.17][k];
         return add(p,[w*cos(t),k*y*.53+rand(-.08,.08),w*.83*sin(t)]);
       });
       for(let j=0;j<8;j++){
         const l=(j+1)%8;
         if(last)face(strata[(k+i)%5],last[j],ring[j],ring[l],last[l],sub(ring[j],p));
         if(k===2)face(strata[(i+2)%5],ring[j],ring[l],add(p,[0,y*1.18,0]),null,Y);
       }
       last=ring;
     }
    }
   }
   for(let i=0;i<19;i++){
    const x=rand(-180,561),z=rand(-230,521);
    if(clearance(x,z)<41)continue;
    const h=rand(42,64),hub=[x,h,z],angle=rand(0,tau);
    pipe(paint,[x,0,z],hub,1.77,.763,14);
    for(let j=0;j<3;j++){
     let a=angle+j*tau/3;pipe(paint,hub,add(hub,[24*cos(a),24*sin(a),1.6]),1.089,.173,8);
    }
    box(red,add(hub,[0,1,0]),[.62,.42,.62]);
   }
  }else{
   // The quay runs along the entire west straight. Beyond it is open water.
   const windowA=m('office',[.979,.587,.231,.35,.11,.85,64]),windowB=m('studio',[.384,.691,.876,.35,.09,.69,64]);
   xml+=ground('dock_water',-168.1,.006,52,312,.014,1040,'bath');
   const tower=(x,z,w,h,d)=>{
     box(glass,[x,h/2,z],[w,h,d]);
     box(steel,[x,h+.425,z],[w+1,.85,d+1]);
     box(black,[x,h+1,z],[w*.53,3.5,d*.59]);
     for(const s of [-1,1]){
      box(steel,[x+s*w*.495,h/2,z],[.51,h,d+.18]);
      box(iColor(x),[x+s*w*.5,h/2,z-d/2],[.56,h,.461]);
     }
     for(let k=4;k<h-1;k+=4){
      box(black,[x,k,z],[w+.35,.42,d+.35]);
      for(const side of [-1,1])for(let j=0;j<4;j++){
       const color=random()<.26?windowA:windowB;
       if(random()<.37)box(color,[x-w*.35+j*w*.23,k+1.54,z+side*(d*.5+.085)],[w*.195,1.54,.16]);
       if(random()<.37)box(color,[x+side*(w*.5+.085),k+1.54,z-d*.35+j*d*.23],[.16,1.54,d*.195]);
      }
     }
     box(red,[x,h+3.2,z],[.6,1,.6]);
   };
   function iColor(x){return Math.sin(x)>.18?neon:steel}
   for(let i=0;i<18;i++)for(let j=0;j<18;j++){
     const x=-41+i*34+rand(-4,4),z=-311+j*39+rand(-5,5);
     if(x<10 || clearance(x,z)<39 || random()<.34)continue;
     tower(x,z,rand(15,26),rand(18,111),rand(15,26));
   }
   for(let j=0;j<20;j++)tower(rand(-421,-357),-265+j*34,rand(18,29),rand(38,172),22);
   const crane=m('gantry',[.886,.206,.015,.4,.61]);
   for(let j=0;j<8;j++){
    const z=-184+j*58,x=-64-j%2*43;
    box(concrete,[x,.566,z],[49,1.16,25]);
    for(const side of [-1,1]){
     beam(crane,[x-7,0,z+side*8],[x-4,27,z+side*4],1.077);
     beam(crane,[x+7,0,z+side*8],[x+4,27,z+side*4],1.077);
     beam(crane,[x+4,27,z+side*4],[x,38,z],.64);
     beam(steel,[x,38,z],[x+31,27,z+side*3],.144);
     beam(crane,[x-16,27,z+side*3],[x+31,27,z+side*3],.83);
     box(glow,[x+31,27,z+side*3],[.973,1,.967]);
    }
    box(red,[x,38.5,z],[.83,.94,.84]);
    box(black,[x-11,28,z],[9,5,7]);
    for(let k=0;k<5;k++)box(k%2?accent:crane,[x+14,2.3,z+k*3-6],[10,2.54,2.694]);
   }
  }
  if(port)buildVenue({name,venue,world,m,frames,point,count,clearance,rand,paint,accent,black,concrete,steel,glass,red,neon,glow});
  world.save(name);
  fs.writeFileSync('worlds/'+file+'.world',xml+' </Entities>\n</World>\n');
 }
}
