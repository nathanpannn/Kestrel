import {dressRoad} from './markings.mjs';
import {nursery} from './plants.mjs';
import {outcrops} from './terrain.mjs';
import {materialReport,inspectVenue,saveReport} from './materials.mjs';
import fs from 'node:fs';
import {venues,buildVenue} from './circuit.mjs';
import {routes,roadFrames,writeRoutes} from './routes.mjs';
import {Pack,X,Y,Z,O,add,mul,unit as norm,sub,lerp,box,beam,pipe,face,grid,mix,random,seedForest,PI,tau,cos,sin,min,max} from './geometry.mjs';

export function bakeCourses({header,player,traffic,entity,physics,xyz,unit,yaw,ground,label}){
 writeRoutes();
 const report=materialReport();
 for(const name of Object.keys(routes)){
  const port=name==='harbour',path=routes[name],count=path.length,world=new Pack();
  const alpine=name==='alpine',gp=['verde','sakura','marina','quay','cape','ember'].includes(name),night=name==='marina';
  const venue=venues[name];
  const m=(key,material)=>world.part(key,material);
  seedForest(venue.seed);
  const rand=(a,b)=>mix(a,b,random());
  m('track',night?[.104,.124,.164,.752,0,0,32]:[.084,.094,.105,.823,0,0,32]);
  m('tire line',night?[.078,.091,.115,.68]:[.058,.062,.071,.685]);
  const paint=m('white line',[.81,.82,.77,.58,.03,0,16]),black=m('graphite',[.044,.053,.069,.6,.27]);
  const accent=m('kerb',[...venue.color,.43]),sand=m('stone',[.48,.293,.152,.91]);
  const steel=m('zinc',[.228,.247,.263,.39,.64]),concrete=m('plinth',[.33,.341,.359,.87]),glass=m('glass',[.018,.048,.084,.168,.52]);
  const glow=m('lamps',[.96,.764,.543,.24,0,night?1.8:port?1.35:1.05,64]),neon=m('guide',port?[.055,.47,.62,.33,0,.57,64]:night?[.046,.39,.96,.22,0,1.02,64]:[1,.324,.054,.23,0,.54,64]);
  const red=m('beacons',[1,.037,.014,.22,0,.95,64]);
  const {frames,point}=roadFrames(path);
  const strip=(group,i,a,b,y)=>face(group,point(i,a,y),point(i,b,y),point(i+1,b,y),point(i+1,a,y),Y);
  const file=alpine?'kestrel':'kestrel_'+name;
  let xml=header.replace('name="kestrel"','name="'+file+'"').replace('Kestrel proving ground',venue.title);
  // Trim exposure, highlight spread and white balance independently for each venue.
  const [exposure,bloom,warmth,tint,contrast,saturation]={
    alpine:[.35,.16,-.047,.003,.021,.98],mesa:[.23,.15,.119,-.019,.039,1.02],
    harbour:[.46,.17,.105,.095,-.035,.945],verde:[.32,.145,.033,.009,.032,.97],
    sakura:[.429,.169,.016,.063,.014,.986],marina:[.54,.113,-.093,.041,-.062,.966],
    quay:[.353,.157,.077,-.026,.038,.96],
    cape:[.288,.146,.028,-.037,.047,1.032],ember:[.391,.148,.096,.032,.028,.972]
  }[name];
  xml=xml.replace('r.grade.exposure" value="0.48','r.grade.exposure" value="'+exposure)
         .replace('r.bloom" value="0.34','r.bloom" value="'+bloom)
         .replace('</ConsoleVariables>',Object.entries({warmth,tint,contrast,saturation}).map(([k,v])=>
           '  <Variable name="r.grade.'+k+'" value="'+v+'" />').join('\n')+'\n </ConsoleVariables>');
  xml+=entity(name,'0 0 0',unit,'',770121)+player;
  if(alpine)xml+=traffic;
  // The coastline and forest have their own floor meshes. A visible generic
  // slab would cover the Atlantic. Keep the continuous static collision box.
  if(name==='cape'||name==='ember'){
    xml=xml.replace('north_degrees="114"',name==='cape'?'north_degrees="56"':'north_degrees="139"')
           .replace('utc_days="9665.198"',name==='cape'?'utc_days="9665.065"':'utc_days="9665.201"');
    xml+=entity('track_base',xyz(330,-.51,130),xyz(1900,1,1900),physics());
  }else xml+=ground('track_base',gp||alpine?330:170,-.51,130,1900,1,1900,port||night||name==='quay'?'gravel':'dirt',true);
  const ice=m('ice',[.273,.439,.577,.39,.065]),snow=m('snow',[.87,.91,.97,.79]);
  const length=2*PI*400;
  const surface=dressRoad({name,m,frames,count,point,steel,black});
  // Surface and guard rails share a sample frame. The only horizontal
  // collision plane is the continuous track base below the painted ribbon.
  for(let i=0;i<count;i++){
   const station=(i+.5)*length/count;
   const icy=alpine&&station>=780&&station<1020;
   surface(i,icy);
   if(icy){
     strip(ice,i,-9.96,4,.009);strip(snow,i,4,9.96,.009);
   }
   if(!gp&&i%3===0)strip(paint,i,-.061,.061,.018);
   for(const side of [-1,1]){
    strip(paint,i,side*7.79,side*7.95,.02);
    for(let j=0;j<2;j++){
     const p=(w,d)=>lerp(point(i,side*w,.035),point(i+1,side*w,.035),d*.5);
     face(j?paint:accent,p(8,j),p(8.87,j),p(8.87,j+1),p(8,j+1),Y);
    }
    const v=(j,y,r=9.93)=>point(i+j,side*r,y);
    const a=v(0,.491),b=v(1,.491),delta=sub(b,a),len=Math.hypot(...delta);
    beam(i%8<2?accent:concrete,a,b,.512,.994);
    if(i%5===1){
      // A recessed joint and two anchor plates on the exposed rail face.
      const panel=(g,h,r,width,height)=>{
        const corner=(u,t)=>point(i,side*r,h+t*height/2,u*width/2);
        face(g,corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),mul(frames[i].r,-side));
      };
      panel(black,.47,9.662,.046,.83);
      for(const h of [.31,.85])panel(steel,h,9.641,.17,.103);
    }
    if(i%9===3){
      const chip=(d,w)=>lerp(point(i,side*w,.038),point(i+1,side*w,.038),d);
      face(concrete,chip(.23,8.01),chip(.28,8.17),chip(.31,8.04),chip(.37,8.01),Y);
    }
    beam(black,v(0,1.005),v(1,1.005),.528,.057);
    beam(port||night?neon:paint,v(0,.725,9.666),v(1,.725,9.666),.031,.059);
    box(i%4===0?red:steel,v(0,1.062),[.161,.092,.14]);
    xml+=entity('guardrail',xyz(...lerp(a,b,.5)),xyz(.526,1.34,len+.29),
      physics().replace('friction_rolling="0.7"','friction_rolling="0.84"').replace('restitution="0.04"','restitution="0.025"'),undefined,yaw(Math.atan2(delta[0],delta[2])));
    if(port||night){
     if(i%2===0)beam(black,v(0,.95),v(0,2.725),.082);
     for(const h of [1.35,2.04,2.68])beam(steel,v(0,h),v(1,h),.017);
    }
    if(i%(night?8:port?11:19)===0&&!(name==='ember'&&i>=28&&i<=43)){
     const x=v(0,7.17,10.62),tip=v(0,7.7,7.31);
     pipe(steel,v(0,0,10.62),x,.139,.082,10);
     beam(steel,x,tip,.135);beam(glow,tip,v(0,7.56,8.37),.37,.138);
     if((port&&i%22===0)||(night&&i%16===0))xml+=entity('lamp',xyz(...tip),unit,'<light flags="0" light_type="2" intensity_photometric="'+(port?22700:32400)+'" range="27" angle="1.18" color_r="1" color_g="'+(port?.72:.91)+'" color_b="'+(port?.43:.875)+'"/>\n',undefined,xyz(Math.SQRT1_2,0,0,Math.SQRT1_2));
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
   const strata=[[.298,.088,.039],[.445,.141,.056],[.562,.228,.1],[.713,.376,.17],[.403,.126,.047]].map((c,j)=>m('ridge'+j,[...c,[.975,.89,.806,.912,.958][j]]));
   const bush=m('juniper',[.16,.214,.081,.84]),stem=m('cacti',[.064,.152,.067,.76]);
   box(sand,[160,-.101,135],[1830,.19,1820]);
   const mesas={name,venue,world,m,frames,point,count,clearance,rand,paint,accent,black,concrete,steel,glass,red,neon,glow};
   buildVenue(mesas);
   const plants=nursery(mesas);
   const rust=m('clay wash',[.388,.178,.081,.96]),dune=m('sand drift',[.55,.35,.196,.913]);
   outcrops(mesas);
   // Steep fins, broad tables and tapering stacks. Bedding planes cant
   // together, but only some resist erosion enough to form cap rocks.
   const profiles=[
     [[-.08,1.12],[.19,.713],[.26,.48],[.75,.305],[.81,.36],[.98,.31],[1,.22]],
     [[-.09,1.3],[.34,.98],[.39,.81],[.83,.77],[.89,.81],[.93,.72],[1,.64]],
     [[-.08,1.29],[.18,.78],[.36,.62],[.4,.64],[.58,.51],[.71,.37],[.766,.38],[.931,.31],[1,.27]]
   ];
   for(let j=0;j<385;j++){
     const x=rand(-478,811),z=rand(-548,789),d=clearance(x,z);
     if(d<31||Math.hypot(x-59,z-211)<76||Math.hypot(x-494,z+44)<92)continue;
     const r=min((d-16)*.54,rand(17,89)),family=j%3;
     if(mesas.reserved(x,z,r*1.39))continue;
     const h=r*rand([1.66,.56,1.22][family],[2.57,1.31,1.89][family]);
     const phase=rand(0,tau),tilt=rand(-.067,.072),depth=rand(.68,1.08);
     const pts=Array.from({length:14},(_,n)=>{
       const a=n*tau/14,u=cos(a),v=sin(a),w=rand(.86,1.09);
       return [u*w,v*depth*w,rand(-.061,.061)];
     });
     const strataSeq=[[0,4,2,1,3,1,2],[0,4,1,2,1,3,2],[0,3,2,1,4,1,3,4,2]][family];
     const profile=profiles[family],top=[x+.093*h*cos(phase),h*1.014,z+.112*r];
     let before;
     for(const [k,[height,width]] of profile.entries()){
       const row=pts.map(([a,b,weather],n)=>{
         const s=width*(1+weather*cos(phase+5*height));
         // Offset the same plane on both sides of each fault. Reducing
         // its throw towards the cap keeps the crest continuous.
         const fault=j%4===0&&a+.74*b>.21?.041*(1-height):0;
         // One regional dip, also used by the arch. Preserve the
         // original random phase as small local erosion.
         // Align bedding across neighbouring formations in world space.
       const dip=.052*(x+a*r*s)-.027*(z+b*r*s);
       const bedding=sin(dip*.18+height*2.4);
       const shelf=(.052*a-.027*b)*s*r/h+.12*tilt*a+.006*sin(n*3+phase)+fault+
         .038*bedding*sin(height*3.14);
         return [x+a*r*s+.093*h*height*cos(phase),
         h*(height+shelf*(1-.52*height**4)),z+b*r*s+.112*height*r];
       });
       for(let t=0;t<row.length;t++){
         const l=(t+1)%row.length;
         if(before){
           const ledge=profile[k-1][1]-profile[k][1];
           const sheltered=pts[t][0]<-.34&&pts[l][0]<-.34;
           const dust=sheltered&&ledge>.145&&(height<.46||profile[k+1]?.[1]>width);
           const [px,py,pz]=row[t];
          const bed=Math.floor((py-.052*px+.027*pz)/11.5);
          const layer=k>1&&ledge<.13?[2,1,4,2,3][(bed%5+5)%5]:strataSeq[k];
          face(dust?rust:strata[layer],before[t],row[t],row[l],before[l],sub(row[t],[x,row[t][1],z]));
         }
         if(k===profile.length-1)face(strata[3],row[t],row[l],top,null,Y);
       }
       before=row;
     }
   }
   // Shallow windblown fans and weathered stones, alternating between
   // pale exposed sand and the red clay below the stratified bluffs.
   for(let i=0;i<count;i++){
     const side=i%2?1:-1,u=side*rand(15,49);
     const at=(d,y,t)=>point(i,u+d,y,t);
     const p=at(0,0,0),d=clearance(p[0],p[2]);
     const r=min(d-11.34,rand(3.8,15));
     if(r<2.7||mesas.reserved(p[0],p[2],r))continue;
     const peak=at(.21*r,.113*r,rand(-2,2));
     const shade=i%3?dune:rust;
     const edge=Array.from({length:10},(_,k)=>at(.59*r*cos(tau*k/10),-.128,r*sin(tau*k/10)));
     for(let k=0;k<10;k++)face(shade,edge[k],edge[(k+1)%10],peak,null,Y);
     for(let k=0;k<7;k++){
       const center=lerp(peak,edge[k],rand(.19,.87)),size=rand(.15,.83);
       if(k%3===1){plants.tuft(center,size+.45,1.477,1);continue}
       const top=add(center,[size*.21,.72*size,0]);
       const at=j=>add(center,[size*cos(tau*j/5),-.14,.77*size*sin(tau*j/5)]);
       for(let n=0;n<5;n++)face(strata[(i+k)%5],at(n),at(n+1),top,null,Y);
     }
   }
   // A sandstone arch and eroded spurs frame the first sweeper.
   const underside=m('arch recess',[.195,.059,.028,.96]);
   // Clip each triangle against the same tilted bedding planes. The strata
   // run all the way through both supports, including the inner faces.
   const bedHeight=([x,y,z])=>y-.052*x+.027*z;
   const beds=[0,4,2,1,3,1,2,4];
   const layStone=(a,b,c,normal,cavity)=>{
     const y=[a,b,c].map(bedHeight),pitch=2.76;
     let polygon=[a,b,c];
     for(let band=Math.floor(min(...y)/pitch);polygon.length>2;band++){
       const limit=(band+1)*pitch,lo=[],hi=[];
       for(const [j,u] of polygon.entries()){
         const v=polygon[(j+1)%polygon.length];
         const h=bedHeight(u)-limit,k=bedHeight(v)-limit;
         if(h<=0)lo.push(u);
         if(h>=0)hi.push(u);
         if(h*k<0){
           const intersection=lerp(u,v,h/(h-k));
           lo.push(intersection);hi.push(intersection);
         }
       }
       const rock=beds[(band%beds.length+beds.length)%beds.length];
       for(let j=2;j<lo.length;j++)face(cavity?(rock===3?strata[0]:underside):strata[rock],lo[0],lo[j-1],lo[j],null,normal);
       polygon=hi;
     }
   };
   const stoneBridge=(x,z,scale,phase)=>{
     let last;
     for(let i=0;i<=52;i++){
       const a=i*PI/52,span=scale*cos(a),e=sin(a);
       const w=scale*(.147+.23*(1-e)+.023*cos(16*a));
       const h=scale*(.94*e-.04)+sin(a*12)*1.2;
       const ring=Array.from({length:12},(_,k)=>{
         const t=tau*k/12;
         const fracture=1+.13*sin(9*a+phase)*cos(3*t)+.06*cos(27*a+t);
         const r=w*rand(.89,1.08)*fracture;
         const u=span+r*cos(t)*cos(a),v=r*1.37*sin(t);
         return [x+u*cos(phase)-v*sin(phase),h+e*r*cos(t),z+v*cos(phase)+u*sin(phase)];
       });
       if(last)for(let k=0;k<12;k++){
         const l=(k+1)%12;
         const normal=sub(ring[k],[x+span*cos(phase),h,z+span*sin(phase)]);
         const cavity=k>=5&&k<=6;
         layStone(last[k],ring[k],ring[l],normal,cavity);
         layStone(last[k],ring[l],last[l],normal,cavity);
       }
       last=ring;
     }
   };
   stoneBridge(59,211,37,-.23);
   stoneBridge(494,-44,51,.87);
   for(let i=0;i<count*5;i++){
    const p=point(i%count,(random()<.5?1:-1)*rand(11.9,38),-.05,rand(-2,2));
    if(clearance(p[0],p[2])<11.4||mesas.reserved(p[0],p[2],1))continue;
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
   const amber=m('yard amber',[.813,.397,.122,.32,.18,.57,64]),bay=m('loading bay',[.19,.215,.251,.69,.31]);
   const windowA=m('dock lights',[.513,.299,.147,.46,.11,.31,64]),windowB=m('dock shade',[.102,.154,.218,.36,.31,.074,64]);
   // The visual water sheet is generated in waterfront(). The physics plane stays dry.
   const tower=(x,z,w,h,d)=>{
     const kind=Math.floor(rand(0,4));
     const warm=rand(.34,.76),office=kind===0||kind===2;
     box(office?glass:bay,[x,h/2,z],[w,h,d]);
     box(steel,[x,h+.255,z],[w+1,.51,d+1]);
     box(black,[x,h+.95,z],[w*.53,2.1,d*.59]);
     if(kind===3)pipe(steel,[x,h,z],[x,h+8,z],.38,.18,7,true);
     for(const s of [-1,1]){
       box(steel,[x+s*w*.495,h/2,z],[.51,h,d+.18]);
       if(kind===2)box(accent,[x+s*w*.5,h/2,z-d/2],[.56,h,.461]);
     }
     if(clearance(x,z)<95){
       box(concrete,[x,3.01,z],[w+.85,6.05,d+1]);
       const tide=m('damp base',[.135,.158,.152,.56]);
       box(tide,[x,.178,z],[w+.96,.397,d+1.12]);
       for(const s of [-1,1]){
         // Runoff gathers by the joints and flares at the wall toe. Keep
         // these static stains separate from the live wet-road layer.
         for(let j=-2;j<=2;j++){
           const u=x+w*.222*j,h=.77+.39*cos(x*.76+j*4.57+z);
           const q=(a,y,t=0)=>[u+a,y,z+s*(d*.5+.567+t)];
           face(tide,q(-.31,.28),q(.36,.28),q(.13,h),q(-.11,h+.19),[0,0,s]);
           face(tide,q(-.31,.021),q(.36,.021),q(.61,.021,.92+h),q(-.12,.021,.68+h),Y);
         }
         box(black,[x,5.7,z+s*(d*.5+1)],[w+.9,.46,2.21]);
         box(amber,[x,5.43,z+s*(d*.5+1.76)],[w*.67,.125,.16]);
         for(let k=-1;k<=1;k++){
           box(k===0?accent:bay,[x+k*w*.295,2.41,z+s*(d*.5+.54)],[w*.248,4.81,.32]);
           box(glass,[x+k*w*.295,3.39,z+s*(d*.5+.73)],[w*.215,.66,.112]);
         }
       }
     }
     const columns=kind===1?3:5;
     for(let k=7;k<h-1;k+=4){
       const lit=random()<(office?.47:.21);
       if(k%16===7)box(steel,[x,k,z],[w+.37,.38,d+.41]);
       for(const side of [-1,1])for(let j=0;j<columns;j++){
         const color=random()<warm&&lit?windowA:random()<.33?windowB:glass;
         if(color===glass&&office)continue;
         const a=(j+.5)/columns-.5;
         const q=(l,y)=>[x+w*(a+l/columns),k+y,z+side*(d*.5+.074)];
         const p=(l,y)=>[x+side*(w*.5+.074),k+y,z+d*(a+l/columns)];
         const pane=(v,n)=>face(color,v(-.349,.51),v(.349,.51),v(.349,2.32),v(-.349,2.32),n);
         pane(q,[0,0,side]);pane(p,[side,0,0]);
       }
     }
     box(red,[x,h+(kind===3?8:2.25),z],[.56,.642,.56]);
   };
   for(let i=0;i<18;i++)for(let j=0;j<18;j++){
     const x=-41+i*34+rand(-4,4),z=-311+j*39+rand(-5,5);
     if(x<10 || clearance(x,z)<39 || random()<.34)continue;
     tower(x,z,rand(15,26),rand(18,111),rand(15,26));
   }
   for(let j=0;j<20;j++)tower(rand(-421,-357),-265+j*34,rand(18,29),rand(38,172),22);
   const crane=m('gantry',[.886,.206,.015,.4,.61]);
   for(let j=0;j<8;j++){
    const z=-184+j*58,x=-64-j%2*43,lift=(j%3-1)*3;
    box(concrete,[x,.566,z],[49,1.16,25]);
    for(const side of [-1,1]){
     beam(crane,[x-7,0,z+side*8],[x-4,27+lift,z+side*4],1.077);
     beam(crane,[x+7,0,z+side*8],[x+4,27+lift,z+side*4],1.077);
     beam(crane,[x+4,27+lift,z+side*4],[x,38+lift,z],.64);
     beam(steel,[x,38+lift,z],[x+31,27+lift,z+side*3],.144);
     beam(crane,[x-16,27+lift,z+side*3],[x+31,27+lift,z+side*3],.83);
     box(amber,[x+31,27+lift,z+side*3],[.84,.88,.812]);
     beam(steel,[x-16,27+lift,z+side*3],[x-12,31+lift,z+side*3],.19);
     box(amber,[x+13,26.47+lift,z+side*3],[2.38,.41,.51]);
    }
    box(red,[x,38.5+lift,z],[.83,.94,.84]);
    box(black,[x-11,28+lift,z],[9,5,7]);
    box(glass,[x+6,25+lift,z],[4.93,3.6,4.37]);
    box(amber,[x+6,23.23+lift,z],[4.98,.154,4.5]);
    for(const side of [-1,1]){
      box(steel,[x+11,1.16,z+side*11],[16.46,.5,.41]);
      box(amber,[x+18.4,1.5,z+side*11],[1.48,.21,.51]);
    }
    for(let k=0;k<5;k++)box(k%2?accent:crane,[x+14,2.3,z+k*3-6],[10,2.54,2.694]);
   }
  }
  if(port)buildVenue({name,venue,world,m,frames,point,count,clearance,rand,paint,accent,black,concrete,steel,glass,red,neon,glow});
  world.save(name);
  inspectVenue(report,name);
  fs.writeFileSync('worlds/'+file+'.world',xml+' </Entities>\n</World>\n');
 }
 saveReport(report);
}
