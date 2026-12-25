import {Pack,X,Y,Z,O,add,sub,mul,dot,unit,cross,lerp,grid,face,pipe,line,beam,box,ellipsoid,torus,lathe,obox,mix,smooth,curve,sat,tau,PI,abs,max,min,sqrt,sin,cos,pow,exp} from './geometry.mjs';

const ember=[.93,.105,.012,.275,.29,0,1], carbon=[.018,.021,.028,.33,.47,0,4],
 satin=[.11,.124,.142,.31,.85],steel=[.58,.6,.62,.253,.85],obsidian=[.009,.012,.018,.22,.45],
 black=[.009,.011,.015,.61],red=[1,.018,.007,.238,.08,.69],ice=[.75,.856,1,.182,.08,1.15],
 smoked=[.025,.051,.072,.132,.43],rubber=[.028,.031,.036,.59,.026,0,8];
const sides=[-1,1];
const wave=(p,c,w)=>exp(-(((p-c)/w)**2));
const width=z=>curve([[-2.14,.783],[-2,.877],[-1.69,.941],[-1.27,.952],[-.66,.905],[.13,.87],[.92,.912],[1.4,.938],[1.79,.905],[2.12,.779]],z);
const crown=z=>curve([[-2.14,.16],[-1.93,.19],[-1.32,.192],[-.4,.138],[.55,.136],[1.25,.136],[1.67,.09],[2.11,-.004]],z);
const shoulder=z=>curve([[-2.14,.141],[-1.9,.201],[-1.35,.244],[-.71,.18],[.1,.137],[.69,.124],[1.36,.169],[1.73,.126],[2.11,-.018]],z);
const deck=(u,z)=>mix(crown(z),shoulder(z),smooth((abs(u)-.5)/.36))-.043*(1-sqrt(1-.994*sat((abs(u)-.902)/.098)**2))+.009*wave(abs(u),.84,.056)-.035*wave(abs(u),.56,.10)*smooth((z-1.16)/.37);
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
 const paint=g('Rosso vulcano',orange),dark=g('shadow',black),trim=g('weave',carbon),piano=g('polished black',obsidian),metal=g('forged aluminium',satin),rim=g('titanium',steel),glass=g('privacy glass',smoked),stop=g('brakelight',[.81,.009,.003,.207,.08,.22]),diode=g('tail signature',red),front=g('driving lights',ice),honey=g('perforated steel',[.077,.082,.092,.43,.86]);
 // Keep the side surface independent of the wheel cut-outs. In particular
 // the door character line must not run uphill as it reaches the arches.
 const family=['berlinetta','meridian','vela','swift'].indexOf(type);
 const creamStripe=g('racing stripe',[[.94,.87,.69,.385],[.69,.77,.9,.305,.5],[.78,.076,.02,.337],[.94,.82,.52,.42]][family]);
 const graphic=g('livery',[1,1,1,.42,.035,0,1024]);
 const floor=z=>-.401+.105*smooth((abs(z)-1.73)/.4);
 const arch=z=>abs(abs(z)-1.325);
 const bottom=z=>floor(z)+(arch(z)<.397 ? .111+.369*sqrt(max(0,1-(arch(z)/.397)**2)) : 0);
 const profile=(s,z,y)=>{
   const a=sat((deck(1,z)-y)/(deck(1,z)-floor(z)));
   const crease=.014*wave(a,.185,.2)*(1-exp(-a*26));
   const scoop=wave(z,-.43,.47)*wave(a,.645,.36)*(swift?.012:shooting?.024:.052);
   return [s*(width(z)+crease-.079*a*a-.013*a-scoop),y,z];
 };
 const spine=(s,z,a)=>profile(s,z,mix(deck(1,z),bottom(z),a));
 // Join the shoulder normal analytically across independent grids so a
 // moving studio highlight runs along the whole fender, including the seams.
 const shoulderNormal=(group,k,s,z)=>{
   const n=unit([s,.237,(width(z-.001)-width(z+.001))*500]);
   for(let j=0;j<3;j++)group.v[k+3+j]=n[j];
 };
 // End the side and hood at the same section. The remaining nose is
 // generated from the actual boundaries of the three fascia bands below.
 const deckTop=paint.v.length;
 grid(paint,54,94,(u,t)=>deckPoint(-cos(PI*u),mix(-2.105,1.86,t)),Y);
 for(let j=0;j<=94;j++)for(const side of sides)
   shoulderNormal(paint,deckTop+8*(j*55+(side<0?0:54)),side,mix(-2.105,1.86,j/94));
 // Each stripe follows the hood rather than intersecting it at a fixed height.
 const nose=(x,y,d=0)=>[x,y,2.137-.193*pow(abs(x)/.929,3)-.016*pow((y+.17)/.24,2)+d];
 const bonnet=(u,t)=>lerp(deckPoint(u,1.86),nose(.808*u,-.012),t);
 const stripe=(part,x0,x1,z0,z1)=>grid(part,5,18,(u,v)=>{
   const a=mix(x0,x1,u),z=mix(z0,z1,v);
   return add(z<=1.86?deckPoint(a,z):bonnet(a,(z-1.86)/.277),[0,.004,0]);
 },Y);
 if(shooting){
   for(const s of sides)stripe(creamStripe,s*.509,s*.528,1.243,2.088);
 }else if(swift){
   stripe(piano,.221,.445,1.263,2.09);
   stripe(creamStripe,.166,.202,1.263,2.09);
 }else if(spider){
   for(const s of sides){
     stripe(trim,s*.045,s*.157,1.262,2.095);
     stripe(creamStripe,s*.172,s*.196,1.262,2.095);
   }
 }else{
   stripe(piano,-.255,-.047,1.262,2.09);
   stripe(creamStripe,-.312,-.279,1.262,2.09);
   stripe(piano,-.255,-.047,-2.091,-1.636);
   stripe(creamStripe,-.312,-.279,-2.091,-1.636);
 }
 // Seal the underside away from the moving tire envelopes.
 box(dark,[0,-.285,0],[1.31,.242,3.87]);
 for(const s of sides){
   for(const pair of [[-2.105,-1.722],[-1.722,-.928],[-.928,.928],[.928,1.722],[1.722,1.86]]){
    const [a,b]=pair;
    const n=b-a>1?48:32,start=paint.v.length;
    grid(paint,n,13,(u,v)=>spine(s,mix(a,b,u),v),mul(X,s));
    for(let j=0;j<=n;j++)shoulderNormal(paint,start+j*8,s,mix(a,b,j/n));
    for(const j of [0,n])for(let k=1;k<=13;k++){
      const i=start+((n+1)*k+j)*8,z=paint.v[i+2],y=paint.v[i+1];
      const nrm=mul(unit(cross(sub(profile(s,z,y+.001),profile(s,z,y-.001)),sub(profile(s,z+.001,y),profile(s,z-.001,y)))),s);
      for(let axis=0;axis<3;axis++)paint.v[i+3+axis]=nrm[axis];
    }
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
   // Sills, blade trim and a flush door handle. The race number patch is
   // sampled from the final row of the shared 4 x 4 circuit decal sheet.
   const skirt=swift?paint:shooting?metal:trim;
   grid(skirt,20,4,(u,v)=>[s*(.84+(swift?.069:.097)*v+.017*sin(u*PI)),-.398+.019*v+.088*pow(1-u,6),mix(-.966,.95,u)],Y);
   beam(skirt,[s*.899,-.37,-.92],[s*(swift?.89:.913),swift?-.374:-.418,.938],.05,.038);
   if(!swift&&!shooting){
     const intake=[[s*.932,.055,-.91],[s*.918,.033,-.462],[s*.899,-.246,-.84],[s*.91,-.22,-.935]];
     face(piano,...intake,mul(X,s));
     line(paint,[intake[1],intake[2],intake[3]],.012);
     for(let i=0;i<4;i++)beam(metal,[s*.932,.018-i*.053,-.886],[s*.923,.008-i*.053,-.55-i*.063],.009,.011);
   }
   const sidePanel=(z,y,d=.006)=>add(profile(s,z,y),[s*d,0,0]);
   const size=swift?.218:.241;
   const offset=graphic.v.length;
   grid(graphic,10,10,(u,v)=>sidePanel(.169+s*(u-.5)*size,-.071+(.5-v)*size),mul(X,s));
   for(let i=offset;i<graphic.v.length;i+=8){
     graphic.v[i+6]=(family+.055+.89*graphic.v[i+6])/4;
     graphic.v[i+7]=(3+.055+.89*graphic.v[i+7])/4;
   }
   const badge=(group,y,z0,z1,dz=0,tilt=0)=>grid(group,16,1,(u,v)=>[s*.902,y+tilt*u+v*.019,mix(z0,z1,u)+dz*v],mul(X,s));
   badge(creamStripe,-.317,-.876,.862,0,shooting?.042:.01);
   if(swift||spider){
     for(let i=0;i<5;i++)badge(swift?trim:creamStripe,-.284,-.815+.089*i,-.757+.089*i,.028);
   }else badge(trim,-.354,-.823,.904,0,.012);
   const handleZ=swift?-.382:-.32;
   grid(piano,12,2,(u,v)=>sidePanel(handleZ+u*.176,.023+.034*v,.004),mul(X,s));
   grid(shooting?rim:metal,12,2,(u,v)=>sidePanel(handleZ+.008+u*.16,.03+.021*v,.01),mul(X,s));
   const seam=(z,t)=>add(spine(s,z,t),[s*.0037,0,0]);
   const sidePath=Array.from({length:13},(_,i)=>seam(-.438-.103*pow(i/12,2),.046+.519*i/12));
   for(let j=1;j<=18;j++)sidePath.push(seam(-.541+j*.07,.565));
   for(let j=1;j<=12;j++)sidePath.push(seam(.719+.043*j/12,.565-.519*j/12));
   line(piano,sidePath,.0032,5);
   if(!swift&&!shooting)for(const z of [-1.55,1.52]){
    const at=(u,v)=>{const pt=deckPoint(s*mix(.706,.843,v),z+u*.31-.155);pt[1]+=.006;return pt};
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
     grid(glass,43,5,(u,v)=>edge(.175+u*.568,v),mul(X,s));
     for(const [lo,hi] of [[0,.19],[.35,.395],[.725,1]])
       grid(lo===.35?piano:paint,16,4,(u,v)=>add(edge(mix(lo,hi,u),v),[s*.012,0,0]),mul(X,s));
     line(paint,Array.from({length:65},(_,i)=>cap(s,i/64)),.027);
     line(trim,Array.from({length:25},(_,i)=>edge(i/24,.982)),.017);
     box(dark,[s*.346,.122,-.242],[.433,.438,.154],.16);
     ellipsoid(trim,[s*.346,.38,-.29],[.129,.115,.07],14,8);
     for(const t of [0,.058,.116])beam(piano,add(cap(s,.12+t*.4),[0,-.1-t,0]),add(cap(s,.168+t*.4),[0,-.1-t,0]),.015);
   }
   grid(paint,24,4,(u,v)=>[1.516*(u-.5),.753+.037*sin(u*PI)+v*.018,-1.839+v*.396+.037*(2*u-1)**2],Y);
   box(trim,[0,.744,-1.739],[1.442,.032,.16],.025);
   box(stop,[0,.744,-1.823],[.611,.014,.012]);
   beam(piano,[-.169,.258,-1.937],[.443,.27,-1.918],.018,.014);
   beam(trim,[-.151,.263,-1.934],[.018,.206,-1.97],.017,.016);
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
     grid(glass,43,5,(u,v)=>edge(.14+u*.618,v),mul(X,s));
     for(const [lo,hi] of [[0,.155],[.315,.347],[.53,.568],[.742,1]])
       grid(lo===0||hi===1?paint:piano,16,4,(u,v)=>add(edge(mix(lo,hi,u),v),[s*.009,0,0]),mul(X,s));
     line(paint,Array.from({length:65},(_,i)=>hatch(s,i/64)),.024);
     line(metal,Array.from({length:30},(_,i)=>edge(i/29,.976)),.009);
     line(piano,Array.from({length:24},(_,i)=>add(hatch(.81*s,.161+.49*i/23),[0,.029,0])),.019);
     line(rim,Array.from({length:26},(_,j)=>add(hatch(s,.149+.544*j/25),[s*.009,.021,0])),.008,5);
     line(metal,Array.from({length:24},(_,j)=>add(edge(.145+.588*j/23,.922),[s*.012,0,0])),.011,6);
     box(dark,[s*.346,.122,-.242],[.433,.438,.154],.16);
     ellipsoid(trim,[s*.346,.38,-.29],[.129,.115,.07],14,8);
   }
   // Body-colour roof extension over a continuous high-level stop strip.
   grid(paint,28,7,(u,v)=>[1.421*(u-.5),.637+.045*sin(u*PI)+.025*v,-1.811+.371*v+.088*(2*u-1)**2],Y);
   line(trim,Array.from({length:29},(_,j)=>[1.417*(j/28-.5),.623+.046*sin(j/28*PI),-1.801+.086*(j/14-1)**2]),.018,6);
   box(stop,[0,.65,-1.828],[.73,.014,.015]);
   for(const s of sides){
     const ridge=(u,v)=>add(hatch(s*(.413+v*.026),.174+u*.51),[0,.007,0]);
     grid(creamStripe,30,1,ridge,Y);
     line(metal,Array.from({length:13},(_,j)=>add(hatch(s*(.97-.16*j/12),.146),[0,.004,.012])),.007,6);
   }
 }else if(spider){
   // Open cockpit, padded twin hoops and tapered rear fairings.
   box(dark,[0,.153,-.05],[1.419,.081,1.397]);
   box(trim,[0,.277,-.376],[1.39,.214,.046],.07);
   beam(piano,[-.694,.385,-.378],[.694,.385,-.378],.025,.032);
   // A narrow vent in the central bulkhead, between the rollover hoops.
   for(let j=0;j<4;j++)box(metal,[0,.262+.026*j,-.347],[.132,.006,.02]);
   for(const s of sides){
     const seat=g('saddle suede',[.102,.028,.015,.673,.012]);
     box(seat,[s*.346,.242,-.236],[.442,.433,.159],.14);
     ellipsoid(trim,[s*.346,.447,-.241],[.153,.122,.078],16,8);
     ellipsoid(seat,[s*.346,.442,-.174],[.119,.089,.032],16,7);
     for(const q of sides){
       beam(seat,[s*.346+q*.177,.192,-.091],[s*.346+q*.18,.386,-.145],.069,.094,X);
       const slot=s*.346+q*.087;
       box(rim,[slot,.391,-.124],[.091,.052,.025],.14);
       box(dark,[slot,.391,-.107],[.073,.033,.019],.14);
       for(let j=0;j<7;j++){
         const stitch=t=>[s*.346+q*.162,.208+t*.024,-.048-t*.0068];
         beam(creamStripe,stitch(j),stitch(j+.63),.0035,.004);
       }
       beam(piano,[s*.346+q*.098,.196,-.12],[s*.346+q*.087,.407,-.15],.034,.016);
       beam(creamStripe,[s*.346+q*.103,.202,-.108],[s*.346+q*.092,.401,-.14],.009,.012);
     }
     const hoop=Array.from({length:31},(_,i)=>[s*.346+.204*cos(i*PI/30),.231+.307*sin(i*PI/30),-.407]);
     line(rim,hoop,.028,9);
     line(trim,hoop.slice(4,27).map(p=>add(p,[0,.006,.008])),.023,7);
     for(const d of sides)box(trim,[s*.346+d*.204,.205,-.407],[.082,.11,.089],.06);
     grid(paint,24,32,(u,v)=>[s*.346+.218*cos(PI*u)*(1-.63*v),.16+.284*sin(PI*u)*(1-smooth(v)),-.46-1.196*v],Y);
     line(piano,[canopy(s,.756),[s*.767,.183,.91],[s*.806,.191,-.45],[s*.64,.192,-1.36]],.028);
     for(const z of [-1.1,-1.26,-1.42])beam(trim,[s*.612,.218,z],[s*.751,.228,z],.031,.017);
     beam(trim,[s*.523,.135,-1.685],[s*.54,.545,-1.961],.061,.134);
     grid(creamStripe,3,23,(u,v)=>[s*.346+(.042*u-.021),.166+.284*(1-smooth(v)),-.473-1.166*v],Y);
     box(trim,[s*.966,.55,-1.934],[.034,.216,.407],.106);
     box(creamStripe,[s*.985,.581,-1.949],[.009,.028,.351],.106);
   }
   grid(trim,56,8,(u,v)=>[1.944*(u-.5),.55+.043*(2*u-1)**2+.025*sin(v*PI),-2.081+.312*v],Y);
   box(trim,[0,.542,-1.935],[1.949,.038,.303]);
   line(metal,Array.from({length:23},(_,j)=>[1.93*(j/22-.5),.551+.043*(j/11-1)**2,-2.083]),.008,5);
   line(trim,Array.from({length:32},(_,i)=>canopy(2*i/31-1,.756)),.027,12);
 }else{
 grid(glass,30,24,(u,t)=>canopy(2*u-1,t*.319),Y);
 grid(piano,34,24,(u,t)=>canopy(2*u-1,.319+t*.437),Y);
 grid(creamStripe,2,16,(u,t)=>add(canopy(-.322+.042*u,.32+.43*t),[0,.004,0]),Y);
 for(const s of sides){
  const edge=(t,f)=>{
   let [x,y,z]=canopy(s,t);
   return [mix(x,s*(width(z)*.918),f),mix(y,deck(.918,z)-.004,f),z-.18*f*(1-t)];
  };
  grid(glass,38,5,(u,v)=>edge(.269+u*.486,v),mul(X,s));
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
  box(dark,[s*.346,.122,-.242],[.433,.438,.154],.16);
     ellipsoid(trim,[s*.346,.38,-.29],[.129,.115,.07],14,8);
  line(dark,Array.from({length:16},(_,i)=>add(canopy(s,.745+.252*i/15),[-s*.013,-.007,0])),.028,10);
 }
 // Individual transparent rear engine cover slats with polished leading edges.
 for(let i=0;i<6;i++){
   const t=.019+.042*i, w=.825-.041*i;
   grid(metal,28,3,(u,v)=>{
    let [x,y,z]=canopy((2*u-1)*w,t+.015*v);
    return [x,y+.017+.012*v,z];
   },Y);
   line(rim,Array.from({length:16},(_,j)=>{const p=canopy((2*j/15-1)*w,t); p[1]+=.018;return p}),.004);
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
 // Moulded gasket follows the exposed upper and lower glass edges.
 for(const t of [.756,1])
   line(dark,Array.from({length:25},(_,i)=>canopy(i/12-1,t)),.008,5);
 // Rear valance. The lower crash panel sits between two painted side cheeks.
 const tail=(x,y,off=0)=>[x,y,-2.134+.153*pow(abs(x)/.935,4)+.024*pow((y+.05)/.3,2)-off];
 const across=(grp,fn,y0,y1,w0,w1,off=0)=>grid(grp,46,5,(u,v)=>fn((2*u-1)*mix(w0,w1,v),mix(y0,y1,v),off),fn===tail?[0,0,-1]:Z);
 across(paint,tail,.088,.168,.864,.807);
 across(piano,tail,-.103,.102,.832,.866,.004);
 across(paint,tail,-.177,-.101,.801,.836);
 across(trim,tail,-.37,-.167,.748,.803,-.011);
 // Closed returns behind the cheek slots and rolled exhaust shoulders.
 across(dark,tail,-.376,.118,.782,.849,-.082);
 for(const s of sides)grid(trim,9,7,(u,v)=>lerp(
   tail(s*mix(.746,.801,v),mix(-.369,-.177,v),-.01),
   spine(s,-1.877,1-v*.45),u),[s,0,-1]);
 for(const s of sides){
  grid(paint,18,12,(u,v)=>{
   const a=tail(s*mix(.744,.852,v),mix(-.371,.095,v),.003);
   return lerp(a,spine(s,-1.94,1-v*.84),u);
  },[s,0,-1]);
  grid(paint,13,12,(u,v)=>lerp(tail(s*.814*v,.167),deckPoint(s*v,-1.947),u),Y);
  if(spider){
    for(const x of [.498,.694]){
      const c=tail(s*x,.011,.047);
      pipe(piano,c,add(c,[0,0,.114]),.099,.101,36,true);
      torus(rim,add(c,[0,0,.001]),Z,.09,.004,36,5);
      torus(diode,c,Z,.073,.01,36,8);
      torus(stop,c,Z,.049,.012,32,7);
      pipe(metal,c,add(c,[0,0,-.005]),.027,.025,16,true);
    }
  }else if(swift){
    grid(trim,13,3,(u,v)=>tail(s*(.475+.343*u),.106-.183*v,.021),[0,0,-1]);
    for(const j of [0,1,2]){
      grid(j===0?diode:stop,14,2,(u,v)=>tail(s*(.5+.29*u),.092-.058*j-.042*v,.029),[0,0,-1]);
    }
  }else if(shooting){
    grid(honey,34,2,(u,v)=>tail(s*.835*u,.093-v*.127,.016),[0,0,-1]);
    grid(diode,38,2,(u,v)=>tail(s*.825*u,.074-v*.017,.028),[0,0,-1]);
    for(let i=0;i<3;i++)beam(stop,tail(s*(.579+.082*i),.049,.032),tail(s*(.533+.082*i),-.07,.032),.033,.023);
  }else{
  grid(trim,26,3,(u,v)=>tail(s*(.199+.636*u),.088+.021*u-.096*v,.011),[0,0,-1]);
  const light=(u,v,shift)=>tail(s*(.21+.613*u-.012*v),.066+.02*u-.02*v-.025*pow(u,8)+shift,.018);
  grid(diode,28,2,(u,v)=>light(u,v,0),[0,0,-1]);
  grid(stop,28,2,(u,v)=>light(u,v,-.031),[0,0,-1]);
  grid(diode,18,2,(u,v)=>tail(s*(.79-.114*u+.019*v),.054-.104*u,.024),[0,0,-1]);
  for(let j=0;j<8;j++){
   const x=.27+.051*j;
   beam(stop,tail(s*x,.007,.014),tail(s*(x+.027),-.03,.014),.014,.02);
  }
  }
  // Hatch has a single polished tip, Vela a centre pair, GT broad oval
  // finishers and coupe four separate rolled lips in the rear valance.
  if(shooting){
    grid(trim,14,3,(u,v)=>tail(s*(.423+u*.31),-.193-v*.148,.025),[0,0,-1]);
    const oval=(u,v)=>{
      const a=u*tau;
      const q=t=>Math.sign(t)*pow(abs(t),.58);
      return tail(s*(.579+q(cos(a))*(.124-.014*v)),-.266+q(sin(a))*(.054-.013*v),.048+.003*v);
    };
    grid(rim,32,2,oval,[0,0,-1]);
    grid(dark,32,1,(u,v)=>lerp(oval(u,1),tail(s*.579,-.266,.039),v*.998),[0,0,-1]);
    beam(metal,tail(s*.49,-.268,.051),tail(s*.672,-.268,.051),.009,.006);
  }else{
    const exits=swift?(s===-1?[.544]:[]):spider?[.092]:[.533,.675];
    for(const a of exits){
      const c=tail(s*a,swift?-.303:spider?-.314:-.256,.046);
      const r=swift?.062:spider?.083:.077;
      pipe(trim,add(c,[0,0,.084]),add(c,[0,0,.017]),r+.024,r,20,true);
      const size=swift?.76:spider?1.095:1;
      const path=points=>points.map(([z,r])=>[z,r*size]);
      lathe(rim,c,[0,0,-1],path([[-.139,.068],[0,.07],[.011,.064],[.012,.054]]),24);
      lathe(dark,c,[0,0,-1],path([[.012,.054],[-.09,.051],[-.091,.0004]]),24);
    }
  }
  beam(diode,tail(s*.725,-.151,.01),tail(s*.533,-.157,.01),.012,.009);
  const fins=swift?[]:shooting?[.206,.34]:spider?[.297,.412,.623,.72]:[.17,.31,.447,.645];
  for(const x of fins){
   const y=shooting?-.407:-.442;
   grid(trim,1,1,(u,v)=>[s*(x+.019*u),y+.116*v+.081*(1-u),-1.739-.397*u],mul(X,s));
   beam(trim,[s*x,-.345,-1.725],[s*(x+.019),y+.03,-2.126],.017,.045);
  }
 }
 if(!shooting&&!swift)beam(stop,[-.311,.149,-2.141],[.311,.149,-2.141],.01,.011);
 // Open hex grille between tail lamps. A perforated strip is much cheaper
 // than beam geometry and still follows the curvature of the rear panel.
 if(!swift&&!shooting)for(let row=0;row<4;row++){
  for(let j=-16;j<=16;j++){
   const x=(j+.5*(row%2))*.041;
   if(abs(x)<.196||spider&&abs(x)>.37)continue;
   const y=-.087+row*.02;
   for(let i=0;i<3;i++){
    const a=i*PI/3,b=a+PI/3;
    const p=(t,r)=>tail(x+.022*r*cos(t),y+.013*r*sin(t),.009);
    face(honey,p(a,1),p(b,1),p(b,.815),p(a,.815),[0,0,-1]);
   }
  }
 }
 const barrier=(f,z,w,h,d,y)=>{
  let panel=g('panel'+f,[...orange.slice(0,6),257],[0,y,z]);
  box(panel,[0,y,z],[w,h,d]);
 };
 barrier(1,-2.061,swift?1.235:1.032,swift?.179:.139,.154,swift?-.194:-.18);
 if(swift){
   for(const s of sides)box(paint,[s*.654,-.216,-2.017],[.151,.107,.105]);
   box(piano,[0,-.265,-2.143],[.993,.026,.018]);
 }
 box(dark,[0,-.192,-2.14],[.498,.14,.025]);
 box(rim,[0,-.193,-2.154],[.454,.114,.009]);
 box(piano,[0,-.194,-2.161],[.435,.101,.009]);
 const plate=g('enamel',[.73,.774,.78,.28,.15,.0038]);
 word(plate,swift?'ST 61':spider?'VR 08':shooting?'GT 42':'KS 17',[0,-.196,-2.17],.074,-1);
 word(plate,swift?'SWIFT':spider?'VELA':shooting?'MERIDIAN':'KESTREL',[0,.025,-2.153],.04,-1);
 grid(swift?paint:trim,52,6,(u,v)=>{
   const q=2*u-1;
   return [.768*q,-.376+.054*pow(abs(q),3)+.022*v,-2.164+.165*pow(abs(q),4)+.294*v];
 },[0,-1,0]);
 for(const s of sides){
   const points=Array.from({length:24},(_,i)=>{
     const q=i/23;
     return [s*.768*q,-.375+.054*pow(q,3),-2.164+.165*pow(q,4)];
   });
   line(swift?paint:trim,points,swift?.017:.023);
   line(metal,points.map(p=>add(p,[0,.021,-.006])),.005);
   if(!swift)for(let j=0;j<5;j++){
      const x=s*(.236+.088*j);
      beam(trim,[x,-.334,-2.118],[x,-.293,-2.125],.021,.028);
   }
 }
 // Front fascia, air intakes, projector lenses and the lower splitter.
 // The inlet and splitter are intentionally recessed between the lamps.
 // Adjacent bands share a complete row, including their end vertices.
 const bands=[[trim,-.374,-.299,.819,.832],[piano,-.299,-.082,.832,.871],[paint,-.082,-.012,.871,.808]];
 for(const band of bands)across(band[0],nose,...band.slice(1));
 grid(paint,54,6,(u,v)=>bonnet(-cos(PI*u),v),Y);
 for(const s of sides){
  for(const [material,y0,y1,w0,w1] of bands){
    const edge=v=>nose(s*mix(w0,w1,v),mix(y0,y1,v));
    const a=material===trim?1:material===piano?10/13:2/13;
    const b=material===trim?10/13:material===piano?2/13:0;
    grid(material===trim?trim:paint,10,5,(u,v)=>{
      const p=lerp(edge(v),spine(s,1.86,mix(a,b,v)),u);
      p[0]+=s*.014*sin(PI*u)*sat((-.012-p[1])/.07);
      return p;
    },[s,0,1]);
  }
  // LED housings deliberately differ in aperture, optic count and brow.
  const projector=(x,y,r)=>{
    const a=nose(s*x,y,.024);
    // Reflector cup, polished aperture and domed projector.
    ellipsoid(metal,a,[r*1.31,r,.022],12,6);
    grid(rim,12,2,(u,v)=>add(a,[r*(1.17-.33*v)*cos(u*tau),r*(.94-.22*v)*sin(u*tau),.015+.009*v]),Z);
    ellipsoid(front,add(a,[0,0,.021]),[r*.84,r*.73,.009],12,5);
  };
  if(swift){
    grid(piano,16,3,(u,v)=>nose(s*(.419+.391*u),-.026-.131*v,.016),Z);
    for(const x of [.521,.715])projector(x,-.091,.051);
    for(const side of sides)grid(metal,16,1,(u,v)=>nose(s*(.421+.384*u),-.092+side*(.061+.008*v),.019),Z);
    grid(front,2,1,(u,v)=>nose(s*(.788+.026*u),-.031-v*.115,.022),Z);
  }else if(shooting){
    grid(piano,22,3,(u,v)=>nose(s*(.327+.493*u),-.045+.017*u-.093*v,.019),Z);
    grid(front,23,2,(u,v)=>nose(s*(.326+.492*u),-.051+.015*u-.016*v,.023),Z);
    for(let i=0;i<5;i++){
      const x=.498+i*.058;
      grid(metal,3,2,(u,v)=>nose(s*(x-.004+.044*u),-.071-.04*v,.022),Z);
      grid(front,3,2,(u,v)=>nose(s*(x+.036*u),-.076-.03*v,.026+.004*sin(PI*u)),Z);
    }
    line(rim,Array.from({length:16},(_,j)=>nose(s*(.402+.408*j/15),-.142+.02*j/15,.024)),.005,5);
  }else if(spider){
    grid(trim,25,3,(u,v)=>nose(s*(.43+.406*u),-.056+.036*u-.104*v,.014),Z);
    for(const x of [.556,.739])projector(x,-.098,.041);
    grid(front,18,2,(u,v)=>nose(s*(.43+.373*u),-.063+.036*u-.014*v,.026),Z);
    beam(front,nose(s*.825,-.041,.021),nose(s*.762,-.241,.021),.022,.019);
  }else{
    grid(trim,22,3,(u,v)=>nose(s*(.349+.494*u),-.052+.043*u-.052*v,.012),Z);
    grid(front,24,2,(u,v)=>nose(s*(.364+.465*u),-.061+.041*u-.017*v,.015),Z);
    for(let j=0;j<4;j++)projector(.49+.084*j,-.107,.03);
    beam(front,nose(s*.825,-.046,.017),nose(s*.788,-.186,.017),.026,.018);
  }
  for(let j=0;j<4;j++)beam(metal,nose(s*.445,-.17-.031*j,.012),nose(s*.774,-.17-.031*j,.012),.017,.009);
  if(swift){
    grid(paint,14,4,(u,v)=>nose(s*(.415+.388*u),-.163-v*.131,.027),Z);
    beam(trim,nose(s*.451,-.224,.046),nose(s*.754,-.224,.046),.027,.021);
  }else if(shooting){
    beam(metal,nose(s*.422,-.087,.033),nose(s*.483,-.303,.031),.037,.044);
    beam(rim,nose(s*.475,-.268,.044),nose(s*.764,-.268,.044),.01,.018);
  }else beam(paint,nose(s*.401,-.089,.022),nose(s*.538,-.312,.022),.049,.047);
  line(piano,Array.from({length:16},(_,j)=>{let p=deckPoint(s*(.348+.239*j/15),2.04-.806*j/15);p[1]+=.003;return p}),.003);
 }
 barrier(0,2.054,1.039,.179,.19,-.204);
 grid(piano,38,5,(u,v)=>[(u-.5)*(.818+v*.16),-.127-.155*v,2.159-.006*(2*u-1)**2],Z);
 for(let j=-10;j<=10;j++)beam(trim,[j*.039,-.129,2.162],[j*.046,-.281,2.162],.015,.012);
 for(const s of sides)beam(rim,[0,-.119,2.163],[s*.421,-.124,2.16],.006,.009);
 word(plate,'K', [0,-.190,2.174],.057,1);
 grid(trim,38,2,(u,v)=>nose((u*2-1)*.838,-.365,-.021+.086*v),Y);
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
   for(let k=2;k<group.v.length;k+=8){
     const z=group.v[k]+origin;
     if(abs(z)>1.76){
       group.v[k]=shorten(z)-revised;
       // Inverse transpose of the shortened nose/tail transform.
       const n=unit([group.v[k+1],group.v[k+2],group.v[k+3]/.652]);
       for(let j=0;j<3;j++)group.v[k+1+j]=n[j];
     }
   }
   group.origin=[group.origin[0],group.origin[1],revised];
 }
 model.save(type);
}

function word(group,caption,c,h,side){
 const letters={2:[7,1,7,4,7],4:[5,5,7,1,1],8:[7,5,7,5,7],W:[5,5,5,7,5],F:[7,4,6,4,4],1:[2,6,2,2,7],6:[7,4,7,5,7],V:[5,5,5,5,2],A:[2,5,7,5,5],M:[5,7,7,5,5],I:[7,2,2,2,7],D:[6,5,5,5,6],N:[5,7,7,7,5],G:[7,4,5,5,7],K:[5,5,6,5,5],E:[7,4,7,4,7],S:[7,4,7,1,7],T:[7,2,2,2,2],R:[6,5,6,5,5],L:[4,4,4,4,7],0:[7,5,5,5,7],7:[7,1,2,2,2]};
 const d=h/5;
 [...caption].forEach((ch,i)=>(letters[ch]||[]).forEach((row,y)=>{
  for(let j=0;j<3;j++)if(row&(4>>j))box(group,add(c,[-side*(5*(i-(caption.length-1)/2)+j-1)*d,(2-y)*d,0]),[d,d,.004]);
 }));
}

// The hub origin and 326 mm outside tyre radius match the suspension rigs.
// Use one shared mesh per axle pair. Only the caliper follows the upright.
function wheels(name,spokes,style){
 const model=new Pack();
 const rim=model.part('turbine',steel),tire=model.part('tread',rubber),hub=model.part('graphite',[.046,.052,.065,.31,.66]),rotor=model.part('rotor',[.34,.346,.357,.43,.89]);
 const caliper=model.part('brake_caliper',[[.73,.038,.012],[.062,.242,.72],[.98,.502,.021],[.53,.055,.028]][style].concat(.235,.22));
 const axis=[-1,0,0],lip=[.23,.222,.235,.209][style],disc=lip-.046;
 // A rounded shoulder, two tread channels, a bead and raised sidewall ribs.
 // Join the spans of the smooth section so the rubber reflects as one arc.
 const sidewall=[[-.111,lip],[-.108,.285],[-.101,.307],[-.09,.319],[-.079,.324],[-.061,.326],[-.02,.326],[.02,.326],[.064,.326],[.081,.324],[.095,.318],[.107,.304],[.113,.288],[.115,.263],[.114,lip+.011],[.109,lip-.003]];
 grid(tire,56,sidewall.length-1,(u,v,i,j)=>{
   const [x,r]=sidewall[j];
   return [-x,r*sin(u*tau),r*cos(u*tau)];
 },1);
 for(const r of [lip+.008,.285]){
   lathe(tire,O,axis,[[.1135,r-.002],[.1165,r],[.1135,r+.002]],52);
 }
 lathe(hub,O,axis,[[-.111,lip+.01],[.109,lip+.01],[.115,lip-.002],[.114,lip-.013],[.085,lip-.016],[-.11,lip-.016]],48);
 lathe(rim,O,axis,[[.114,lip+.003],[.116,lip],[.116,lip-.007],[.112,lip-.01]],52);
 lathe(rotor,O,axis,[[.042,disc-.005],[.049,disc],[.064,disc],[.064,.064],[.068,.061]],44);
 // Turned lip is visually distinct from the rougher swept rotor face.
 lathe(rim,O,axis,[[.0643,disc],[.0648,disc-.004]],44);
 lathe(hub,O,axis,[[.044,.067],[.091,.067],[.109,.049],[.109,.022],[.112,.0002]],24);
 lathe(rim,O,axis,[[.109,.022],[.114,.019],[.114,.015]],20);
 // Flush perforations on a brushed disc instead of hundreds of solid bolts.
 const point=(r,a,x)=>[-x,r*cos(a),r*sin(a)];
 for(let i=0;i<28;i++)for(let j=0;j<2;j++){
   const r=disc-.014-j*.022,a=tau*(i+.42*j)/28;
   const p=t=>add(point(r,a,.0655),[0,.004*cos(t*tau/5),.004*sin(t*tau/5)]);
   for(let h=1;h<=3;h++)face(hub,p(0),p(h),p(h+1),null,axis);
 }
 // The outer face of the caliper sits just behind the spinning spokes.
 for(let j=0;j<3;j++){
   const a=1.12+.255*j;
   beam(caliper,point(disc-.014,a,.071),point(disc-.014,a+.263,.071),.047,.021,X);
   beam(caliper,point(disc+.003,a,.046),point(disc+.003,a+.263,.046),.012,.046,X);
 }
 const lugCount=style===3?4:5;
 for(let i=0;i<lugCount;i++){
   const a=(i+.5)*tau/lugCount;
   pipe(rim,point(.037,a,.101),point(.037,a,.116),.008,.007,6,true);
 }
 // Machined faces with dark returns. Each wheel has its own spoke profile.
 const spoke=(p,q,width,tip,cut)=>{
   const perp=unit(cross(X,sub(q,p)));
   const edge=(u,sign,depth)=>add(lerp(p,q,u),add(mul(perp,sign*mix(width,tip,u)*.5),[depth,0,0]));
   for(const s of sides){
     face(hub,edge(0,s,0),edge(1,s,0),edge(1,s,.013),edge(0,s,.013),mul(perp,s));
     face(rim,edge(0,s,0),edge(1,s,0),edge(1,.81*s,-.002),edge(0,.81*s,-.002),axis);
   }
   face(cut?hub:rim,edge(0,-.81,-.002),edge(1,-.81,-.002),edge(1,.81,-.002),edge(0,.81,-.002),axis);
 };
 for(let i=0;i<spokes;i++){
   const a=tau*i/spokes,p=(r,t,x=.107)=>point(r,a+t,x);
   if(style===0){
     // Coupe: swept twin vanes with a diamond-cut shoulder.
     for(const sign of sides)spoke(p(.045,sign*.103,.113),p(lip-.009,.14+sign*.112),.018,.024,sign<0);
   }else if(style===1){
     // GT: straight paired polished forks with a dark channel.
     spoke(p(.043,0,.111),p(.104,0,.094),.038,.032,false);
     for(const sign of sides)spoke(p(.098,sign*.065,.095),p(lip-.009,sign*.124),.019,.011,false);
   }else if(style===2){
     // Speedster: five deeply scalloped, split Y-spokes.
     spoke(p(.043,0,.113),p(.128,.084,.100),.049,.022,false);
     for(const sign of sides)spoke(p(.12,.077,.101),p(lip-.009,.18+sign*.254),.021,.037,false);
   }else{
     // Hatch: small, lightweight eight spoke wheel.
     spoke(p(.042,0,.11),p(lip-.013,.025,.096),.033,.022,false);
   }
 }
 for(let i=0;i<48;i++){
   const t=i*tau/48;
   const a=[0,.326*cos(t),.326*sin(t)],b=[0,.325*cos(t+.049),.325*sin(t+.049)];
   for(const s of sides){
     const edge=(p,x)=>add(p,[s*x,0,0]);
     const at=(u,v)=>add(lerp(edge(a,.024),edge(b,.077),u),[0,.0019*cos(t)-v*.004*sin(t),.0019*sin(t)+v*.004*cos(t)]);
     face(hub,at(0,0),at(1,0),at(1,1),at(0,1),a);
   }
 }
 model.save(name);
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
wheels('forged',10,0);
wheels('forged_gt',10,1);
wheels('forged_r',5,2);
wheels('forged_s',8,3);
traffic();
