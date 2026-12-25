import {Pack,X,Y,Z,O,add,sub,mul,dot,unit,lerp,grid,face,pipe,line,beam,box,ellipsoid,torus,lathe,obox,mix,smooth,curve,sat,tau,PI,abs,max,min,sqrt,sin,cos,pow,exp} from './geometry.mjs';

const ember=[.93,.105,.012,.275,.29,0,1], carbon=[.018,.021,.028,.33,.47,0,4],
 satin=[.11,.124,.142,.31,.85],steel=[.46,.48,.51,.22,.94],obsidian=[.009,.012,.018,.22,.45],
 black=[.005,.006,.008,.62],red=[1,.005,.002,.2,.04,1.8],ice=[.79,.9,1,.14,.01,2.6],
 smoked=[.013,.027,.043,.095,.53],rubber=[.013,.015,.018,.58,.02,0,8];
const sides=[-1,1];
const wave=(p,c,w)=>exp(-(((p-c)/w)**2));
const width=z=>curve([[-2.14,.783],[-2,.877],[-1.69,.941],[-1.27,.952],[-.66,.905],[.13,.87],[.92,.912],[1.4,.938],[1.79,.905],[2.12,.779]],z);
const crown=z=>curve([[-2.14,.16],[-1.93,.19],[-1.32,.192],[-.4,.138],[.55,.136],[1.25,.136],[1.67,.09],[2.11,-.004]],z);
const shoulder=z=>curve([[-2.14,.141],[-1.9,.201],[-1.35,.244],[-.71,.18],[.1,.137],[.69,.124],[1.36,.169],[1.73,.126],[2.11,-.018]],z);
const deck=(u,z)=>mix(crown(z),shoulder(z),smooth((abs(u)-.5)/.36))-.051*smooth((abs(u)-.93)/.065)+.009*wave(abs(u),.84,.056)-.035*wave(abs(u),.56,.10)*smooth((z-1.16)/.37);
const deckPoint=(u,z)=>[u*width(z),deck(u,z),z];
const cabin=t=>[curve([[0,.77],[.24,.648],[.39,.596],[.73,.593],[1,.752]],t),curve([[0,.195],[.195,.484],[.345,.617],[.52,.65],[.72,.606],[1,.159]],t),mix(-1.641,1.275,t)];
const canopy=(u,t)=>{
 let [w,h,z]=cabin(t);
 return [w*u,h-(.016+.044*sin(t*PI))*u*u,z+(.075-.146*t)*u*u];
};
function berlinetta(type='berlinetta'){
 const swift=type==='swift';
 const shooting=type==='meridian', spider=type==='vela';
 const orange=swift?[.019,.536,.334,.253,.31,0,1]:shooting?[.023,.214,.697,.256,.38,0,1]:spider?[.86,.881,.814,.26,.27,0,1]:ember;
 const model=new Pack(),g=(name,mat,org)=>model.part(name,mat,org);
 const paint=g('Rosso vulcano',orange),dark=g('shadow',black),trim=g('weave',carbon),piano=g('polished black',obsidian),metal=g('forged aluminium',satin),rim=g('titanium',steel),glass=g('privacy glass',smoked),stop=g('brakelight',[1,.006,.002,.175,.08,.48]),diode=g('tail signature',red),front=g('driving lights',ice),honey=g('perforated steel',[.077,.082,.092,.43,.86]);
 // Compound curves across the two rear shoulders, bonnet and wheel arches.
 grid(paint,52,94,(u,t)=>deckPoint(2*u-1,mix(-2.105,2.101,t)),Y);
 const arch=z=>abs(abs(z)-1.325);
 const bottom=z=>-.401+.105*smooth((abs(z)-1.73)/.4)+
    (arch(z)<.397 ? .111+.369*sqrt(max(0,1-(arch(z)/.397)**2)) : 0);
 const spine=(s,z,a)=>{
   const h=mix(deck(1,z),bottom(z),a);
   let w=width(z)-.041*a-.051*a*a+.025*wave(a,.22,.20)-.065*wave(a,.65,.25)*wave(z,-.43,.48);
   return [s*w,h,z];
 };
 // Seal the underside away from the moving tire envelopes.
 box(dark,[0,-.285,0],[1.31,.242,3.87]);
 for(const s of sides){
   for(const pair of [[-2.105,-1.722],[-1.722,-.928],[-.928,.928],[.928,1.722],[1.722,2.101]]){
    const [a,b]=pair;
    grid(paint,56,13,(u,v)=>spine(s,mix(a,b,u),v),mul(X,s));
   }
   for(const k of sides){
    const cut=(u,v)=>[s*(.698+.25*v),-.291+.366*sin(u*PI),k*1.325+.39*cos(u*PI)];
    grid(dark,38,2,cut,[0,-1,0]);
    // Inner arch liner and returns. Keep the wheel camera from seeing through the engine bay at full droop.
    grid(dark,36,3,(u,v)=>[s*.657,mix(-.41,-.266+.396*sin(PI*u),v),k*1.325+.438*cos(PI*u)],mul(X,s));
    grid(dark,36,4,(u,v)=>[s*mix(.652,.922,v),-.271+.368*sin(PI*u),k*1.325+.421*cos(PI*u)],[0,-1,0]);
    for(const dir of sides)box(dark,[s*.767,-.315,k*1.325+dir*.411],[.227,.194,.028]);
    grid(paint,48,5,(u,v)=>{
     const z=k*1.325+.401*cos(u*PI), y=-.299+.369*sin(PI*u);
     const x=width(z)-.011+.013*sin(PI*v);
     return [s*x,y+v*.031*sin(u*PI),z+.035*v*cos(u*PI)];
    },mul(X,s));
    grid(trim,42,2,(u,v)=>[s*(width(k*1.325+.402*cos(u*PI))-.012-.083*v),-.30+.37*sin(PI*u),k*1.325+.4*cos(u*PI)],[0,-1,0]);
   }
   // Sill, inset radiator duct and flush door handle.
   const p=g(s<0?'panel2':'panel3',[...orange.slice(0,6),257],[s*.846,-.285,0]);
   box(p,[s*.854,-.3,.009],[.089,.158,1.80]);
   grid(trim,28,5,(u,v)=>[s*(.84+.099*v+.017*sin(u*PI)),-.398+.019*v+.088*pow(1-u,6),mix(-.966,.95,u)],Y);
   beam(trim,[s*.899,-.37,-.92],[s*.913,-.418,.938],.063,.047);
   const intake=[[s*.944,.089,-.91],[s*.922,.069,-.43],[s*.875,-.252,-.84],[s*.904,-.223,-.95]];
   face(piano,...intake,mul(X,s));
   line(paint,[intake[1],intake[2],intake[3]],.014);
   for(let i=0;i<4;i++)beam(metal,[s*.94,.038-i*.053,-.88],[s*.925,.028-i*.053,-.55-i*.056],.011,.011);
   beam(metal,[s*.913,.057,-.27],[s*.903,.056,-.097],.015,.021);
   const seam=(z,t)=>add(spine(s,z,t),[s*.002,0,0]);
   const sidePath=Array.from({length:19},(_,i)=>seam(-.394-.188*pow(i/18,2),.046+.747*i/18));
   for(let j=0;j<19;j++)sidePath.push(seam(-.582+j*.074,.793));
   for(let j=1;j<=18;j++)sidePath.push(seam(.75+.034*j/18,.793-.747*j/18));
   line(piano,sidePath,.0026);
   for(const z of [-1.55,1.52]){
    const at=(u,v)=>{let pt=deckPoint(s*mix(.706,.843,v),z+u*.31-.155);pt[1]+=.006;return pt};
    grid(piano,12,6,at,Y);
    for(let j=0;j<5;j++)beam(metal,at(.12+j*.18,.05),at(.15+j*.18,.95),.012,.011);
   }
   // Wing mirrors with integrated indicator and reflective inserts.
   beam(trim,[s*.774,.181,.581],[s*.963,.256,.54],.048,.035);
   ellipsoid(piano,[s*.985,.27,.513],[.136,.063,.106]);
   ellipsoid(paint,[s*.984,.289,.528],[.135,.047,.1]);
   ellipsoid(rim,[s*.982,.265,.441],[.098,.044,.013]);
   beam(front,[s*.985,.268,.614],[s*1.087,.272,.566],.008,.005);
 }
 // Cabin and the sloped glass use the same crown and taper along the roofline.
 const creamStripe=g('racing stripe',[.94,.82,.52,.42]);
 if(swift){
   // A shorter rear overhang, upright C pillars and a contrasting cap.
   const cap=(u,t)=>{
     if(t>.72)return canopy(u,t);
     const z=mix(-1.94,.459,t/.72)+u*u*(.064-.058*t);
     const h=curve([[0,.185],[.10,.661],[.16,.793],[.5,.774],[.64,.706],[.72,.606]],t);
     return [u*curve([[0,.807],[.14,.733],[.56,.704],[.72,.598]],t),h-.038*u*u,z];
   };
   grid(glass,30,18,(u,t)=>cap(2*u-1,t*.127),Y);
   grid(piano,32,30,(u,t)=>cap(2*u-1,.127+.629*t),Y);
   for(const s of sides){
     const edge=(t,v)=>{const q=cap(s,t);return lerp(q,[s*width(q[2])*.93,deck(.93,q[2]),q[2]],v)};
     grid(glass,54,5,edge,mul(X,s));
     for(const [lo,hi] of [[0,.19],[.35,.395],[.725,1]])
       grid(lo===.35?piano:paint,16,4,(u,v)=>add(edge(mix(lo,hi,u),v),[s*.012,0,0]),mul(X,s));
     line(paint,Array.from({length:65},(_,i)=>cap(s,i/64)),.027);
     line(trim,Array.from({length:25},(_,i)=>edge(i/24,.982)),.017);
     box(dark,[s*.346,.164,-.242],[.445,.517,.141],.16);
     for(const t of [0,.058,.116])beam(piano,add(cap(s,.12+t*.4),[0,-.1-t,0]),add(cap(s,.168+t*.4),[0,-.1-t,0]),.015);
     line(creamStripe,Array.from({length:24},(_,i)=>add(spine(s,-.84+i*.073,.62),[s*.009,0,0])),.018);
   }
   box(piano,[0,.752,-1.574],[1.54,.044,.29],.045);
   box(stop,[0,.738,-1.73],[.82,.021,.019]);
 }else if(shooting){
   // Long roof, swept D pillars and a near-vertical rear hatch.
   const hatch=(u,t)=>{
     if(t>.72)return canopy(u,t);
     const z=mix(-1.993,.459,t/.72)+u*u*(.12-.13*t);
     const h=curve([[0,.183],[.08,.535],[.146,.675],[.37,.694],[.62,.664],[.72,.606]],t);
     const w=curve([[0,.79],[.15,.698],[.56,.656],[.72,.598]],t);
     return [u*w,h-.047*u*u,z];
   };
   grid(glass,36,18,(u,t)=>hatch(2*u-1,t*.144),Y);
   grid(paint,36,35,(u,t)=>hatch(2*u-1,.144+.612*t),Y);
   for(const s of sides){
     const edge=(t,v)=>{const q=hatch(s,t);return lerp(q,[s*width(q[2])*.93,deck(.93,q[2]),q[2]],v)};
     grid(glass,58,5,edge,mul(X,s));
     for(const [lo,hi] of [[0,.155],[.315,.347],[.53,.568],[.742,1]])
       grid(lo===0||hi===1?paint:piano,16,4,(u,v)=>add(edge(mix(lo,hi,u),v),[s*.009,0,0]),mul(X,s));
     line(paint,Array.from({length:65},(_,i)=>hatch(s,i/64)),.024);
     line(metal,Array.from({length:30},(_,i)=>edge(i/29,.976)),.009);
     line(piano,Array.from({length:24},(_,i)=>add(hatch(.81*s,.161+.49*i/23),[0,.029,0])),.019);
     box(trim,[s*.558,.603,-1.617],[.087,.115,.32],.16);
     box(dark,[s*.346,.164,-.242],[.445,.517,.141],.16);
   }
   box(trim,[0,.679,-1.622],[1.47,.049,.364],.046);
   box(stop,[0,.662,-1.809],[.79,.019,.021]);
 }else if(spider){
   // Open cockpit, padded twin hoops and tapered rear fairings.
   box(dark,[0,.153,-.05],[1.419,.081,1.397]);
   for(const s of sides){
     box(dark,[s*.346,.242,-.236],[.442,.433,.159],.14);
     ellipsoid(trim,[s*.346,.447,-.241],[.153,.122,.078]);
     const hoop=Array.from({length:31},(_,i)=>[s*.346+.204*cos(i*PI/30),.231+.307*sin(i*PI/30),-.407]);
     line(metal,hoop,.032,10);
     grid(paint,24,32,(u,v)=>[s*.346+.218*cos(PI*u)*(1-.63*v),.16+.284*sin(PI*u)*(1-smooth(v)),-.46-1.196*v],Y);
     line(piano,[canopy(s,.756),[s*.767,.183,.91],[s*.806,.191,-.45],[s*.64,.192,-1.36]],.028);
     for(const z of [-1.1,-1.26,-1.42])beam(trim,[s*.612,.218,z],[s*.751,.228,z],.031,.017);
     beam(trim,[s*.523,.135,-1.685],[s*.54,.545,-1.961],.061,.134);
     box(trim,[s*.966,.55,-1.934],[.034,.216,.407],.106);
     for(const a of [-1,1])grid(trim,7,32,(u,t)=>add(deckPoint(a*mix(.045,.157,u),mix(.82,2.095,t)),[0,.008,0]),Y);
   }
   grid(trim,56,8,(u,v)=>[1.944*(u-.5),.55+.043*(2*u-1)**2+.025*sin(v*PI),-2.081+.312*v],Y);
   box(trim,[0,.542,-1.935],[1.949,.038,.303]);
   line(trim,Array.from({length:32},(_,i)=>canopy(2*i/31-1,.756)),.027,12);
 }else{
 grid(glass,30,24,(u,t)=>canopy(2*u-1,t*.319),Y);
 grid(piano,34,24,(u,t)=>canopy(2*u-1,.319+t*.437),Y);
 for(const s of sides){
  const edge=(t,f)=>{
   let [x,y,z]=canopy(s,t);
   return [mix(x,s*(width(z)*.918),f),mix(y,deck(.918,z)-.004,f),z-.18*f*(1-t)];
  };
  grid(glass,50,5,(u,v)=>edge(u,v),mul(X,s));
  for(let [lo,hi] of [[.001,.292],[.741,.996],[.43,.47]])
    grid(lo<.4?paint:piano,18,4,(u,v)=>{let p=edge(mix(lo,hi,u),v);p[0]+=s*.005;return p},mul(X,s));
  grid(paint,50,5,(u,v)=>{
   let [x,y,z]=canopy(s*(.907+.093*v),u);return [x+s*.006,y+.008,z];
  },Y);
  line(paint,Array.from({length:42},(_,i)=>canopy(s,i/41)),.021,10);
  line(trim,Array.from({length:35},(_,i)=>edge(i/34,.988)),.013);
  line(metal,Array.from({length:17},(_,i)=>edge(.3+.44*i/16,.965)),.004);
  for(let j=0;j<4;j++){
   const t=.06+.037*j;
   line(trim,[edge(t,.24),edge(t+.045,.92)].map(([x,y,z])=>[x+s*.015,y,z]),.017);
  }
  // Seat bolsters and cabin trim.
  box(dark,[s*.346,.164,-.242],[.445,.517,.141],.16);
  ellipsoid(trim,[s*.344,.416,-.274],[.138,.117,.071]);
  line(dark,Array.from({length:16},(_,i)=>add(canopy(s,.745+.252*i/15),[-s*.013,-.007,0])),.028,10);
 }
 // Individual transparent rear engine cover slats with polished leading edges.
 for(let i=0;i<6;i++){
   const t=.019+.042*i, w=.825-.041*i;
   grid(trim,28,3,(u,v)=>{
    let [x,y,z]=canopy((2*u-1)*w,t+.015*v);
    return [x,y+.017+.012*v,z];
   },Y);
   line(metal,Array.from({length:16},(_,j)=>{const p=canopy((2*j/15-1)*w,t); p[1]+=.018;return p}),.004);
 }
 const blade=g('aerofoil',[...carbon.slice(0,6),132],[0,.283,-1.888]);
 for(const side of sides)grid(blade,52,6,(u,v)=>{
   const x=2*u-1;
   return [.874*x,.283+.024*x*x+.021*sin(PI*v)+.011*side,-1.985+.196*v+.056*x*x];
 },mul(Y,side));
 grid(blade,48,1,(u,v)=>{let x=2*u-1;return [.874*x,.272+.024*x*x+.022*v,-1.985+.056*x*x]},[0,0,-1]);
 const legs=g('actuator',[.07,.072,.075,.375,.55,0,128],[0,.205,-1.888]);
 for(const s of sides){
   beam(legs,[s*.453,.06,-1.836],[s*.497,.288,-1.89],.038,.072);
   box(blade,[s*.863,.309,-1.839],[.018,.074,.233],.18);
 }
 }
 grid(g('windshield',[.1,.16,.24,.045,0,0,2]),32,18,(u,t)=>canopy(2*u-1,.756+.244*t),Y);
 // Rear valance. The lower crash panel sits between two painted side cheeks.
 const tail=(x,y,off=0)=>[x,y,-2.134+.153*pow(abs(x)/.935,4)+.024*pow((y+.05)/.3,2)-off];
 const across=(grp,fn,y0,y1,w0,w1,off=0)=>grid(grp,46,5,(u,v)=>fn((2*u-1)*mix(w0,w1,v),mix(y0,y1,v),off),fn===tail?[0,0,-1]:Z);
 across(paint,tail,.088,.168,.864,.807);
 across(piano,tail,-.103,.102,.832,.866,.004);
 across(paint,tail,-.171,-.107,.801,.836);
 across(trim,tail,-.37,-.167,.748,.803,-.041);
 for(const s of sides){
  grid(paint,18,12,(u,v)=>{
   const a=tail(s*mix(.747,.852,v),mix(-.339,.101,v));
   return lerp(a,spine(s,-1.94,1-v*.84),u);
  },[s,0,-1]);
  grid(paint,13,12,(u,v)=>lerp(tail(s*.814*v,.167),deckPoint(s*v,-1.947),u),Y);
  if(spider){
    for(const x of [.498,.694]){
      const c=tail(s*x,.011,.047);
      pipe(piano,c,add(c,[0,0,.114]),.099,.101,36,true);
      torus(diode,c,Z,.075,.013,40);
      torus(stop,c,Z,.047,.014,32);
    }
  }else if(swift){
    for(const j of [0,1,2]){
      grid(j===0?diode:stop,14,2,(u,v)=>tail(s*(.5+.29*u),.092-.058*j-.042*v,.029),[0,0,-1]);
    }
  }else if(shooting){
    grid(diode,38,2,(u,v)=>tail(s*.825*u,.074-v*.021,.028),[0,0,-1]);
    for(let i=0;i<3;i++)beam(stop,tail(s*(.579+.082*i),.049,.032),tail(s*(.533+.082*i),-.07,.032),.033,.023);
  }else{
  const light=(u,v,shift)=>tail(s*(.21+.613*u-.012*v),.066+.02*u-.02*v-.025*pow(u,8)+shift,.018);
  grid(diode,28,2,(u,v)=>light(u,v,0),[0,0,-1]);
  grid(stop,28,2,(u,v)=>light(u,v,-.031),[0,0,-1]);
  grid(diode,18,2,(u,v)=>tail(s*(.79-.114*u+.019*v),.054-.104*u,.024),[0,0,-1]);
  for(let j=0;j<8;j++){
   const x=.27+.051*j;
   beam(stop,tail(s*x,.007,.014),tail(s*(x+.027),-.03,.014),.014,.02);
  }
  }
  let axis=[0,0,-1];
  for(const a of [.533,.675]){
   const c=tail(s*a,-.255,.065);
   lathe(rim,c,axis,[[-.139,.068],[0,.07],[.011,.064],[.012,.054]],28);
   lathe(dark,c,axis,[[.012,.054],[-.09,.051],[-.091,.0004]],28);
  }
  beam(diode,tail(s*.725,-.151,.01),tail(s*.533,-.157,.01),.012,.009);
  for(const x of [.17,.31,.447,.645]){
   grid(trim,1,1,(u,v)=>[s*(x+.019*u),-.442+.116*v+.081*(1-u),-1.739-.397*u],mul(X,s));
   beam(trim,[s*x,-.345,-1.725],[s*(x+.019),-.412,-2.126],.017,.045);
  }
 }
 beam(stop,[-.311,.149,-2.141],[.311,.149,-2.141],.01,.011);
 for(let row=0;row<4;row++){
  for(let j=-21;j<=21;j++){
   let x=(j+.5*(row%2))*.036;
   if(abs(x)<.21)continue;
   const y=-.086+row*.023;
   for(let i=0;i<3;i++){
    let a=i*PI/3,b=a+PI/3;
    beam(honey,tail(x+.018*cos(a),y+.012*sin(a),.01),tail(x+.018*cos(b),y+.012*sin(b),.01),.0027);
   }
  }
 }
 const barrier=(f,z,w,h,d,y)=>{
  let panel=g('panel'+f,[...orange.slice(0,6),257],[0,y,z]);
  box(panel,[0,y,z],[w,h,d]);
 };
 barrier(1,-2.061,1.032,.139,.154,-.18);
 box(dark,[0,-.192,-2.14],[.498,.14,.025]);
 box(rim,[0,-.193,-2.154],[.454,.114,.009]);
 box(piano,[0,-.194,-2.161],[.435,.101,.009]);
 const plate=g('enamel',[.73,.774,.78,.28,.15,.0038]);
 word(plate,swift?'ST 16':spider?'VR 07':shooting?'GT 07':'KS 07',[0,-.196,-2.17],.074,-1);
 word(plate,swift?'SWIFT':spider?'VELA':shooting?'MERIDIAN':'KESTREL',[0,.025,-2.153],.04,-1);
 grid(trim,52,6,(u,v)=>{
   const q=2*u-1;
   return [.768*q,-.376+.054*pow(abs(q),3)+.022*v,-2.164+.165*pow(abs(q),4)+.294*v];
 },[0,-1,0]);
 for(const s of sides){
   const points=Array.from({length:24},(_,i)=>{
     const q=i/23;
     return [s*.768*q,-.375+.054*pow(q,3),-2.164+.165*pow(q,4)];
   });
   line(trim,points,.023);
   line(metal,points.map(p=>add(p,[0,.021,-.006])),.005);
   for(let j=0;j<5;j++){
      const x=s*(.236+.088*j);
      beam(trim,[x,-.334,-2.118],[x,-.293,-2.125],.021,.028);
   }
 }
 // Front fascia, air intakes, projector lenses and the lower splitter.
 const nose=(x,y,d=0)=>[x,y,2.137-.193*pow(abs(x)/.929,3)-.016*pow((y+.17)/.24,2)+d];
 across(paint,nose,-.082,-.012,.871,.808);
 across(piano,nose,-.299,-.079,.832,.881);
 across(trim,nose,-.374,-.288,.857,.817,.011);
 for(const s of sides){
  grid(paint,16,5,(u,v)=>lerp(nose(s*.822*u,-.016),deckPoint(s*u,1.905),v),Y);
  grid(paint,12,9,(u,v)=>lerp(nose(s*mix(.817,.844,v),mix(-.318,-.042,v)),spine(s,1.86,1-.8*v),u),[s,0,1]);
  grid(front,24,2,(u,v)=>nose(s*(.364+.465*u),-.061+.041*u-.017*v,.015),Z);
  for(let j=0;j<4;j++){
   const a=nose(s*(.49+.084*j),-.107,.022);
   ellipsoid(metal,a,[.045,.031,.022],12,6);
   ellipsoid(front,add(a,[0,0,.023]),[.027,.017,.01],12,5);
  }
  for(let j=0;j<4;j++)beam(metal,nose(s*.445,-.17-.031*j,.012),nose(s*.774,-.17-.031*j,.012),.017,.009);
  beam(paint,nose(s*.401,-.089,.022),nose(s*.538,-.312,.022),.049,.047);
  beam(front,nose(s*.825,-.046,.017),nose(s*.788,-.186,.017),.026,.018);
  line(piano,Array.from({length:16},(_,j)=>{let p=deckPoint(s*(.348+.239*j/15),2.04-.806*j/15);p[1]+=.003;return p}),.003);
 }
 barrier(0,2.054,1.039,.179,.19,-.204);
 grid(piano,38,5,(u,v)=>[(u-.5)*(.818+v*.16),-.127-.155*v,2.159-.006*(2*u-1)**2],Z);
 for(let j=-10;j<=10;j++)beam(trim,[j*.039,-.129,2.162],[j*.046,-.281,2.162],.015,.012);
 for(const s of sides)beam(rim,[0,-.119,2.163],[s*.421,-.124,2.16],.006,.009);
 word(plate,'K', [0,-.190,2.174],.057,1);
 grid(trim,38,2,(u,v)=>nose((u*2-1)*.917,-.365,.03+.05*v),Y);
 // Cockpit, leather binnacle, vents, steering rim and moving spokes.
 const leather=g('nappa',[.014,.017,.023,.66,.02]);
 box(leather,[0,.132,.765],[1.516,.169,.575]);
 ellipsoid(leather,[-.313,.206,.701],[.282,.085,.177]);
 box(trim,[-.305,.195,.493],[.415,.156,.025],.09);
 box(glass,[-.305,.195,.472],[.375,.137,.014],.09);
 const dial=g('gauge marks',[.678,.87,1,.25,.1,.059]);
 const signal=g('red zone',[.89,.027,.004,.24,.04,.088]);
 for(const s of sides){
   const center=[-.305+s*.085,.197,.449];
   const point=(a,r)=>add(center,[-cos(a)*r,sin(a)*r,0]);
   pipe(dark,center,add(center,[0,0,.016]),.061,.061,44,true);
   torus(metal,center,Z,.059,.003,46,6);
   for(let j=0;j<41;j++){
     const a=-.69+j*4.52/40;
     beam(j>33?signal:dial,point(a,.055),point(a,j%4?.052:.044),j%4?.001:.0025,.002,Z);
   }
   const pivot=add(center,[0,0,-.006]);
   const needle=g(s<0?'tach needle':'speed needle',[1,.052,.029,.16,.05,.129,128],pivot);
   beam(needle,pivot,add(pivot,[-.047,0,0]),.0026,.002,Z);
   pipe(metal,pivot,add(pivot,[0,0,-.004]),.006,.006,12,true);
 }
 line(metal,[[-.736,.133,.461],[-.59,.148,.465],[-.531,.114,.467],[-.104,.114,.467],[-.054,.18,.465],[.67,.18,.465]],.004);
 for(let i=0;i<25;i++)box(i>19?signal:dial,[-.422+i*.00975,.272,.467],[.006,.003,.003]);
 for(const s of sides)for(let j=0;j<5;j++)box(metal,[s*.646,.189-j*.012,.47],[.129,.004,.016]);
 let c=[-.305,.15,.401];
 let wheel=g('handwheel',[.013,.014,.018,.45,.17,0,128],c);
 torus(wheel,c,Z,.161,.018,48);
 for(const theta of [-PI/2,.16,PI-.16])beam(wheel,c,add(c,[.157*cos(theta),.157*sin(theta),0]),.031,.029,Z);
 pipe(wheel,add(c,[0,0,-.029]),add(c,[0,0,.039]),.061,.061,24,true);
 if(swift)for(const group of model.groups.values()){
   // Transform in body coordinates, including the detachable bumpers.
   const shorten=z=>abs(z)>1.76?Math.sign(z)*(1.76+(abs(z)-1.76)*.652):z;
   const origin=group.origin[2],revised=shorten(origin);
   for(let k=2;k<group.v.length;k+=8)group.v[k]=shorten(group.v[k]+origin)-revised;
   group.origin=[group.origin[0],group.origin[1],revised];
 }
 model.save(type);
}

function word(group,caption,c,h,side){
 const letters={W:[5,5,5,7,5],F:[7,4,6,4,4],1:[2,6,2,2,7],6:[7,4,7,5,7],V:[5,5,5,5,2],A:[2,5,7,5,5],M:[5,7,7,5,5],I:[7,2,2,2,7],D:[6,5,5,5,6],N:[5,7,7,7,5],G:[7,4,5,5,7],K:[5,5,6,5,5],E:[7,4,7,4,7],S:[7,4,7,1,7],T:[7,2,2,2,2],R:[6,5,6,5,5],L:[4,4,4,4,7],0:[7,5,5,5,7],7:[7,1,2,2,2]};
 const d=h/5;
 [...caption].forEach((ch,i)=>(letters[ch]||[]).forEach((row,y)=>{
  for(let j=0;j<3;j++)if(row&(4>>j))box(group,add(c,[-side*(5*(i-(caption.length-1)/2)+j-1)*d,(2-y)*d,0]),[d,d,.004]);
 }));
}

function wheels(){
 const model=new Pack(),rim=model.part('turbine',steel),tire=model.part('tread',rubber),hub=model.part('graphite',obsidian),rotor=model.part('rotor',satin);
 const axis=[-1,0,0];
 lathe(tire,O,axis,[[-.111,.241],[-.111,.285],[-.103,.31],[-.088,.324],[-.072,.326],[.072,.326],[.092,.321],[.108,.305],[.115,.261],[.111,.229]],64);
 lathe(hub,O,axis,[[-.113,.245],[.109,.245],[.115,.231],[.115,.215],[.086,.212],[-.109,.212]],56);
 lathe(rim,O,axis,[[.113,.231],[.115,.23],[.115,.224],[.108,.221]],64);
 for(const radius of [.248,.263,.292])torus(tire,[-.111,0,0],axis,radius,.0017,72,6);
 lathe(rotor,O,axis,[[.055,.19],[.066,.19],[.066,.043]],48);
 lathe(hub,O,axis,[[.044,.064],[.099,.063],[.11,.053],[.111,.001]],28);
 for(let i=0;i<10;i++){
  const a=i*tau/10;
  const p=(r,aa,xx)=>[-xx,r*cos(aa+a),r*sin(aa+a)];
  for(const sign of sides){
   beam(hub,p(.048,0,.1),p(.224,.127+sign*.129,.099),.019,.029,X);
   beam(rim,p(.053,0,.119),p(.225,.127+sign*.129,.113),.009,.006,X);
  }
  if(i%2===0)pipe(rim,p(.037,0,.104),p(.037,0,.119),.009,.008,6,true);
  for(let k=0;k<4;k++)for(let r of [.144,.167]){
   pipe(hub,p(r,k*.157,.065),p(r,k*.157,.067),.004,.004,5,true);
  }
 }
 for(let i=0;i<56;i++){
  const t=i*tau/56;
  const a=[0,.326*cos(t),.326*sin(t)], b=[0,.325*cos(t+.049),.325*sin(t+.049)];
  for(const s of sides)beam(hub,add(a,[s*.026,0,0]),add(b,[s*.088,0,0]),.005,.004);
 }
 model.save('forged');
}
function traffic(){
 const model=new Pack(),skin=model.part('skin',ember),tint=model.part('tint',smoked),tyre=model.part('tire',rubber),silver=model.part('rims',satin);
 const light=model.part('lights',ice),tail=model.part('lamps',red);
 const ring=[[0,-.346],[.736,-.346],[.863,-.235],[.889,.018],[.82,.12],[.661,.17],[0,.17]];
 for(const s of sides){
  for(let k=0;k<6;k++)grid(skin,18,1,(u,v,i,j)=>{
   let [x,y]=ring[k+j], z=4.13*u-2.065;
   return [s*x*(1-.124*pow(abs(2*u-1),7)),y-.098*pow(u,8),z];
  },-s);
  for(let ax of sides){
   const center=[s*.761,-.307,ax*1.275];
   pipe(tyre,center,add(center,[s*.149,0,0]),.313,.313,18,true);
   pipe(silver,add(center,[s*.144,0,0]),add(center,[s*.153,0,0]),.19,.19,14,true);
  }
  beam(tail,[s*.246,.018,-2.092],[s*.74,.035,-2.077],.052,.06);
  beam(light,[s*.316,-.058,2.083],[s*.72,-.046,2.072],.045,.058);
 }
 box(skin,[0,-.127,-2.02],[1.52,.433,.104]);
 box(skin,[0,-.178,2.022],[1.52,.316,.104]);
 box(tint,[0,-.206,2.082],[.882,.148,.044]);
 box(silver,[0,-.144,-2.096],[.366,.094,.03]);
 const base=[[-1.485,.143,.793],[-.722,.588,.641],[.25,.581,.612],[1.139,.159,.767]];
 for(let k=0;k<3;k++){
  const [z,y,w]=base[k], [zz,yy,ww]=base[k+1];
  grid(k===1?skin:tint,12,4,(u,v)=>[(u*2-1)*mix(w,ww,v),mix(y,yy,v)+.044*sin(PI*u),mix(z,zz,v)],Y);
  for(let s of sides){
   grid(tint,1,1,(u,v)=>[s*mix(mix(w,ww,u),.825,v),mix(mix(y,yy,u),.109,v),mix(z,zz,u)],mul(X,s));
   beam(skin,[s*w,y,z],[s*ww,yy,zz],.055,.051);
  }
 }
 model.save('touring');
}
berlinetta();
berlinetta('meridian');
berlinetta('vela');
berlinetta('swift');
wheels();
traffic();
