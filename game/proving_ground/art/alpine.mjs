// A closed alpine circuit. All scenery is deterministic and outside the tire solver.
import {railX,turnSegments,bendPoint,barrierWidth,straightEnd,channels,byChannel} from './circuit.mjs';
import {seedForest,Pack,X,Y,Z,O,add,sub,mul,dot,unit,lerp,grid,face,pipe,line,beam,box,ellipsoid,torus,lathe,obox,mix,smooth,curve,sat,tau,PI,abs,max,min,sqrt,sin,cos,pow,exp,random as rand} from './geometry.mjs';
const world=new Pack(),range=(lo,hi)=>mix(lo,hi,rand()),choose=list=>list[Math.floor(rand()*list.length)];
const part=(n,m,r=0)=>world.part(n,m,O,r);
const white=[.73,.72,.653,.51,.078],zinc=[.31,.327,.34,.33,.69],charcoal=[.033,.041,.048,.53,.5],
  iron=[.078,.092,.108,.42,.63],red=[.614,.025,.012,.6,.055],ochre=[.89,.41,.013,.47,.26],
  basalt=[.093,.091,.085,.84],turquoise=[.019,.166,.16,.38,.58],light=[1,.722,.415,.19,.05,1.48],
  concrete=[.286,.268,.243,.88],glass=[.079,.119,.16,.105,.85],off=[.009,.013,.019,.47,.65];
const sides=[-1,1];
const fract=x=>x-Math.floor(x), hash=(a,b)=>fract(sin(a*342.157+b*75.48)*35214.861);
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
function fbm(x,y){
 let sum=0,amp=.48;
 for(let i=0;i<6;i++){sum+=noise(x,y)*amp;[x,y]=[1.92*x+.69*y,.69*x-1.92*y];amp*=.54}
 return sum;
}
// Share normals across material boundaries without erasing the rocky ridgelines.
function soften(groups,fraction) {
 const sums=new Map();
 const key=(v,i)=>v[i].toFixed(3)+','+v[i+1].toFixed(3)+','+v[i+2].toFixed(3);
 for(const {v} of groups)for(let i=0;i<v.length;i+=8){
   const name=key(v,i);
   sums.set(name,add(sums.get(name)??O,v.slice(i+3,i+6)));
 }
 for(const {v} of groups)for(let i=0;i<v.length;i+=8){
   const n=unit(lerp(v.slice(i+3,i+6),unit(sums.get(key(v,i))),fraction));
   for(let j=0;j<3;j++)v[i+3+j]=n[j];
 }
}
// Ridge strips have a broken crest, steep fissures, scree and lingering snow.
const alpine=[[.073,.082,.103,.98],[.134,.146,.156,.93],[.201,.204,.209,.92],[.328,.327,.331,.9],[.67,.71,.763,.85],[.827,.832,.86,.91],[.039,.064,.056,.99],[.064,.091,.072,.98]];
for(let k=0;k<3;k++){
 const N=[840,1024,1200][k], M=[47,62,68][k], dist=[255,661,1322][k];
 const cliffs=part('ridge'+k,alpine[[6,1,2][k]]);
 const terrainPoint=(i,j)=>{
  const t=tau*i/N, v=j/M, a=cos(t),b=sin(t);
  const ridges=fbm(6.3*a+7*k,6.3*b-2.3*k), crag=fbm(45*a+2*k,45*b+3*k);
  const valley=smooth((.7*a+.97*b-.66)/.5)*smooth((a-.02)/.32);
  const H=dist*(.055+.053*k+.307*ridges+.052*crag)*(1-.78*valley);
  const ridge=.58+.21*noise(a*4,b*4);
  const shoulder=v/ridge;
  const shape=pow(shoulder,1.44)-smooth((shoulder-.88)/.22)*(pow(shoulder,1.44)-1+(v-ridge)*2.78);
  const erosion=fbm(19*a+v*3,19*b+v*4);
  const y=-13+H*(shape*(.73+.42*erosion)+.034*(crag-.5)+.023*(fbm(73*a+v*5,73*b-v*4)-.45));
  const d=dist*(.59+v*.72+.23*(ridges-.45)+.11*(erosion-.41));
  return [40+d*a,y,525+(d+590)*b];
 };
 grid(cliffs,N,M,(u,v,i,j)=>terrainPoint(i,j),Y);
 if(k===2){
   // Exposed crags stay bare. Let snow fill high, gently inclined gullies.
   const snow=part('snowcaps',alpine[4]), moved=new Map(),survivors=[];
   const verts=cliffs.v;
   for(let i=0;i<cliffs.i.length;i+=3){
     const a=cliffs.i[i]*8;
     const height=verts[a+1], slope=verts[a+4];
     if(height>296+83*fbm(verts[a]*.008,verts[a+2]*.008)+58*(1-slope) && slope>.32){
       for(let j=0;j<3;j++){
         const index=cliffs.i[i+j];
         if(!moved.has(index)){
           moved.set(index,snow.v.length/8);
           snow.v.push(...verts.slice(8*index,8*index+8));
         }
         snow.i.push(moved.get(index));
       }
     }else survivors.push(cliffs.i[i],cliffs.i[i+1],cliffs.i[i+2]);
   }
   cliffs.i=survivors;
 }
}
seedForest(3432887180);
// Leave open banks along both sides of the infield.
const bank=z=>11.4+(channels.edge+channels.width-11.4)*smooth((z-210)/28)*smooth((820-z)/28);
const fields=[[.098,.117,.04,.98],[.09,.102,.041,.97],[.128,.139,.058,.96],[.13,.12,.07,.93],[.067,.088,.037,.97]];
for(let k=0;k<3;k++){
 const mats=fields.map((c,i)=>part('foothill'+k+i,c));
 const N=125,M=22;
 const p=(i,j)=>{
   let z=-160+i*11.336,u=j/M;
   const x=k===0?-40-155*u:k===1?96+165*u:bank(z)+(80-2*bank(z))*u;
   const h=fbm(x*.019,z*.019);
   let y=k===2? .035+(.85+8.2*h)*sin(u*PI)*smooth((z+55)/90)*smooth((1100-z)/90) : .033+u*(18+52*h)+.19*rand();
   if(k===2 && (z< -48 || z>1100))y=-.84;
   return [x,y,z];
 };
 const rows=Array.from({length:N+1},(_,i)=>Array.from({length:M+1},(_,j)=>p(i,j)));
 for(let i=0;i<N;i++)for(let j=0;j<M;j++)
  face(mats[1],rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1],Y);
 soften(mats,1);
}
// Layered, uneven boughs and drooping edges keep the pine silhouette irregular.
const pineMats=[[.017,.048,.032,.94],[.028,.076,.049,.95],[.051,.096,.054,.9],[.061,.115,.056,.95],[.113,.135,.056,.96]];
const bark=[.079,.048,.032,.95];
function forest(block){
 const b=part('bark'+block,bark,460);
 const leaves=pineMats.map((m,i)=>part('spruce'+block+'_'+i,m,630));
 return (x,z,h,w,close)=>{
  const y=-.46;
  const dx=range(-.033,.033)*h;
  if(close)pipe(b,[x,y,z],[x+dx*.61,y+h*.76,z],h*.014,h*.004,6);
  const near=close && ((x>=10 && x<27) || (x>45 && x<=67) || x>-24 && x<0 || (x>96 && x<108));
  if(near){
    // Each bough fans into alternating drooping sprays. Break up the outline and let sun through.
    const levels=15, tone=choose([0,0,1]);
    const bare=range(.13,.28);
    pipe(b,[x+dx*.58,y+h*.718,z],[x+dx,y+h,z],.007*h,.001*h,5);
    for(let k=0;k<levels;k++){
      const v=k/levels;
      const spread=w*1.25*pow(1-v,.71);
      const phase=k*2.4, count=7-Math.floor(v*3);
      for(let j=0;j<count;j++){
        const a=phase+tau*(j+range(-.26,.26))/count;
        const len=spread*range(.55,1.16), sag=len*range(.24,.68);
        const c=[x+dx*v,y+(bare+(.989-bare)*v+range(-.023,.02))*h,z];
        const leaf=(u,p,t)=>[c[0]+len*(u*cos(a)-p*sin(a)),c[1]-sag*(1-(u-1)**2)+len*(t+.26*u*u),z+len*(u*sin(a)+p*cos(a))];
        const end=leaf(1,0,.09),ridge=leaf(.55,0,.21),root=leaf(0,0,-.03);
        const idx=min(3,Math.floor(tone+1.63*v+rand()*1.3));
        for(const side of sides){
          const corner=leaf(.46,.29*side,-.064);
          face(leaves[idx],root,corner,ridge,null,Y);
          face(leaves[idx],ridge,corner,end,null,Y);
          face(leaves[max(0,idx-1)],root,end,corner,null,[0,-1,0]);
          for(let b=0;b<3;b++){
            const t=.07+.236*b, e=range(.28,.435)*(1-t*.48);
            const tip=leaf(t+e,e*side,range(-.18,.09));
            const back=leaf(t,.05*side,.127),front=leaf(t+.357,.06*side,.074);
            face(leaves[idx+1],back,tip,front,null,Y);
            face(leaves[idx],tip,back,leaf(t+.316,.176*side,-.115),null,[0,-1,0]);
          }
        }
      }
    }
    return;
  }
  // Break the outline of distant trees up into interleaved whorls, with gaps between the outer shoots.
  const levels=close?13:10,N=close?7:5;
  const variant=rand()<.25?1:0;
  if(!close)pipe(b,[x,y,z],[x+dx*.7,y+h*.875,z],h*.013,h*.006,4);
  for(let k=0;k<levels;k++){
   const v=k/levels, spread=w*pow(1-v,.71), c=y+h*(.23+.76*v);
   const base=[x+dx*v,c,z];
   for(let j=0;j<N;j++){
    const a=2.4*k+tau*(j+range(-.25,.25))/N;
    const offset=(angle,width,lift)=>[base[0]+width*spread*cos(angle),c+lift*h,z+width*spread*sin(angle)];
    const p=offset(a-.72,.48,-.048),q=offset(a+.68,.43,-.031);
    const ridge=offset(a,.19,.059),tip=offset(a,range(.67,1.32),range(-.069,.004));
    const idx=min(4,Math.floor(.2+v+range(.1,1.9))+variant);
    face(leaves[idx],p,ridge,tip,null,Y);
    face(leaves[idx],tip,ridge,q,null,Y);
    face(leaves[max(0,idx-1)],p,tip,q,null,[0,-1,0]);
   }
  }
 };
}
for(let n=0;n<8;n++){
 const tree=forest(n);
 for(let i=0;i<38;i++){
   const z=-47+n*143+rand()*140;
   const x=choose([range(17,25),range(53,65),range(97,132),range(-71,-43)]);
   const h=range(7,19);
   tree(byChannel(x,z)?(x<40?18.7:61.3):x,z,h,h*range(.103,.206),true);
 }
 for(let i=0;i<91;i++){
  const z=-157+n*178+178*rand();
  let x=choose([range(-146,-42),range(107,207)]);
  const h=range(16,41);tree(x,z,h,h*range(.084,.157),false);
 }
 for(let i=0;i<13;i++){
   const z=-46+n*143+i*10.96;
   if(rand()<.21)continue;
   const h=range(5.6,12.5);
   tree(bank(z)+range(1.8,4.6),z,h,h*.094,true);
   if(z>287)tree(-17-rand()*4,z,h*1.2,h*.141,true);
 }
}
for(const s of sides){
 const tree=forest('rim'+s);
 for(let i=0;i<90;i++){
  const h=range(6,23);
  tree(range(-88,172),525+s*range(648,713),h,h*range(.099,.228),i%5===0);
 }
}
const brush=[...fields,[.23,.182,.064,.96],[.31,.271,.097,.93]].map((m,i)=>part('wild grass'+i,m,190));
for(let i=0;i<15000;i++){
 const z=range(-46,1096),x=choose([range(8.2,13.4),range(-14.4,-8.55),range(88.6,97),range(67,71.5)]);
 if((x<0 && z<265) || byChannel(x,z))continue;
 const h=range(.043,.218);
 for(let j=0;j<3;j++){
  const a=range(0,PI),l=range(.009,.035),r=x+range(-.17,.17), t=z+range(-.17,.17);
  const p=[r-l*cos(a),-.019,t-l*sin(a)],q=[r+l*cos(a),-.019,t+l*sin(a)],tip=[r+.091,h*range(.41,1.14),t+.04];
  face(choose(brush),p,tip,q);face(choose(brush),q,tip,p);
 }
}
// Lichened outcrops and low juniper at the base of the central slope.
for(let n=0;n<6;n++){
 const shrub=pineMats.map((m,i)=>part('juniper'+n+'_'+i,m,295));
 const rock=alpine.slice(0,3).map((m,i)=>part('scree'+n+'_'+i,m,315));
 for(let i=0;i<158;i++){
   const z=-44+n*190+rand()*187,x=range(bank(z)+.05,23.8);
   const u=(x-bank(z))/(80-2*bank(z));
   const y=.035+(.85+8.2*fbm(x*.019,z*.019))*sin(u*PI)*smooth((z+55)/90)*smooth((1100-z)/90);
   const r=range(.19,1.12), stone=rand()<.22;
   let m=choose(stone?rock:shrub);
   for(let j=0;j<(stone?1:3);j++){
    const cx=x+range(-.41,.41)*r,cz=z+range(-.58,.58)*r,h=r*range(.29,.93);
    const pos=Array.from({length:7},(_,k)=>{
      const a=tau*k/7;
      return [cx+cos(a)*r*range(.49,.96),y+h*range(.05,.48),cz+sin(a)*r*range(.58,1.16)];
    });
    const point=[cx+.04*r,y+h,cz];
    for(let k=0;k<7;k++){
      let p=pos[k],q=pos[(k+1)%7];
      face(m,p,point,q,null,Y);
      face(m,p,q,[cx,y-.78,cz]);
      if(!stone){
        const v=lerp(p,point,.37);
        face(choose(shrub),p,[v[0]-.08,v[1]+.28*r,v[2]+.16*r],q,null,Y);
      }
    }
   }
 }
 soften(shrub,.64);
}
const turbine=part('windfarm',white),marker=part('beacons',[1,.03,.003,.29,.03,1.7]);
for(let j=0;j<4;j++){
 const [x,z,h]=[[-120,480,75],[129,558,87],[155,721,74],[187,890,68]][j];
 const hub=[x,h,z];
 pipe(turbine,[x,0,z],hub,2.9,1.38,14);
 box(turbine,hub,[3.67,3.71,8.7]);
 ellipsoid(marker,[x,h+2,z],[.44,.42,.42],10,4);
 const c=[x,h,z-5.2];
 const rotor=world.part('rotor'+j,[...white,0,128],c);
 ellipsoid(rotor,c,[2.38,2.38,2.8],14,7);
 for(let k=0;k<3;k++){
  const a=k*tau/3;
  const vertex=(r,w,d)=>add(c,[r*sin(a)+w*cos(a),r*cos(a)-w*sin(a),d]);
  for(const s of sides)grid(rotor,16,5,(u,v)=>vertex(1+35*u,(v-.5)*(.25+3.62*sin(PI*pow(u,.7)))-1.33*u,.49*s*sin(PI*v)+.42*v-.45*u),mul(Z,s));
 }
}

// Braced timing bridges, vertical signal pods and checkered timing strips.
const frame=part('powder coat',charcoal),edge=part('rolled steel',zinc),chrome=part('bolts',[.41,.391,.35,.27,.78]);
const safety=part('vermilion',red),pearl=part('pearl',white),plinth=part('plinth',concrete),gold=part('hazard',ochre);
const tubes=part('tubes',iron), recess=part('recess',off),strip=part('LEDs',light);
const redLed=part('red LED',[1,.017,.007,.15,.024,1.6]),greenLed=part('green LED',[.025,.93,.56,.18,.042,1.4]);
for(const z of [10,255,500,745,990]){
 for(const side of sides){
  const x=8.46*side;
  box(plinth,[x,.46,z],[.776,.932,1.542]);
  for(const d of sides){
   box(frame,[x,3.35,z+d*.412],[.173,5.744,.176]);
   for(let i=0;i<5;i++){
    beam(edge,[x-.092,1+i,z-.42],[x-.092,2+i,z+.42],.086);
    beam(edge,[x+.092,1+i,z-.42],[x+.092,2+i,z+.42],.086);
   }
   for(const h of [4.86,6.37])box(frame,[0,h,z+d*.347],[17.1,.13,.103]);
  }
  for(let i=0;i<9;i++){
   let h=1.131+i*.117;
   box(i%2?gold:recess,[x,h,z-.523],[.39,.113,.032]);
  }
  for(let i=0;i<8;i++){
   const dx=i*1.042;
   beam(tubes,[side*dx,4.89,z],[side*(dx+1.042),6.32,z],.104);
   beam(tubes,[side*dx,6.32,z],[side*(dx+1.042),4.89,z],.095);
  }
  box(frame,[side*4.32,5.63,z-.247],[3,1.279,.124]);
  for(let j=0;j<3;j++){
   let x0=side*(3.24+j*.637);
   beam(j===2?safety:pearl,[x0,5.263,z-.326],[x0+.396*side,6.014,z-.326],.245,.047,Z);
  }
  box(recess,[side*6.963,5.57,z-.471],[1.316,.687,.196]);
  for(let j=0;j<3;j++){
    let dx=side*(6.518+j*.441);
    pipe(tubes,[dx,5.593,z-.55],[dx,5.593,z-.773],.198,.202,16);
    pipe(z===990?redLed:greenLed,[dx,5.593,z-.654],[dx,5.593,z-.674],.16,.16,16,true);
  }
  box(redLed,[side*4.28,4.788,z-.377],[8.211,.029,.037]);
  box(strip,[side*4.28,4.779,z],[7.984,.065,.044]);
 }
 for(let j=0;j<40;j++){
  box(pearl,[(j-19.5)*.375,.024,z+(j%2?-.268:.261)],[.374,.006,.326]);
 }
}
// W-beam rails, discrete rumble strips, road seams, countdown boards and track lighting.
const tar=part('rubber pickup',[.021,.022,.025,.72,.0,0,64],320);
const gridWhite=part('box paint',[...white,0,80],320);
for(let n=0;n<6;n++){
 const z=-50+192*n, run=Math.min(192,straightEnd-z);
 let posts=part('posts'+n,iron,390),rail=part('rail'+n,zinc,520),curb=part('curb'+n,red,550),stone=part('stone'+n,white,550);
 let wire=part('wire'+n,charcoal,152);
 for(const lane of [0,80])for(const side of sides){
  const right=lane===0&&side===1,x=railX(lane,side);
  for(let j=0;j<32;j++){
   const here=z+j*6;
   box(posts,[x,.514,here],[.138,1.013,.135]);
   if(right || lane===80&&side===-1){
    beam(posts,[x,0,here],[x,3.057,here],.065);
    beam(posts,[x,3.048,here],[x-side*.343,3.56,here],.072);
    box(j%3===0?curb:stone,[x-side*.086,.56,here],[.094,.525,.381]);
   }
   if(j%3===0)box(strip,[x-side*.134,.895,here],[.115,.061,.065]);
  }
  if(right || lane===80&&side===-1) for(let h=0;h<9;h++)
    box(wire,[x-side*max(0,h-6)*.151,1.048+.306*h,z+run/2],[.013,.011,run]);
  for(let j=0;j<4;j++)box(rail,[x-side*(j%2?.083:.132),.367+j*.136,z+run/2],[.056,.152,run],0);
  for(let j=0;j<run/2;j++){
   let sz=z+j*2+1;
   box(j%2?stone:curb,[lane+side*7.967,.025,sz],[.548,.045,1.995]);
   if(j%3!==1)box(posts,[lane+side*8.22,.034,sz],[.073,.062,1.9]);
  }
  box(tar,[lane+side*5.6,.012,z+run/2],[.022,.002,run-1]);
 }
 for(let j=0;j<4;j++){
  const here=z+15+j*48;
  for(const lane of [0,80]){
   const side=lane===0?1:-1;
   let x=lane+side*10.69;
   pipe(posts,[x,0,here],[x,8.529,here],.122,.074,9);
   beam(rail,[x,8.134,here],[x-side*2.616,8.871,here],.094);
   beam(posts,[x,7.643,here],[x-side*.978,8.421,here],.049);
   box(frame,[x-side*2.725,8.89,here],[.888,.162,.418]);
   box(strip,[x-side*2.725,8.806,here],[.797,.031,.362]);
  }
 }
}
for(let j=0;j<35;j++){
 const z=j*27+2,x=j%2?-2.73:3.75;
 box(gridWhite,[x,.021,z],[2.572,.005,.052]);
 for(const s of sides)box(gridWhite,[x+s*1.26,.021,z-.442],[.05,.005,.887]);
 if(j%2===0)box(gold,[x+1.68,.021,z],[.457,.006,.07]);
}
for(const end of sides){
 const z=end===1?1100:-50;
 for(let j=0;j<turnSegments;j++){
  let a=PI*j/turnSegments,b=PI*(j+1)/turnSegments;
  const at=(t,r,h)=>[40-r*cos(t),h,z+end*r*sin(t)];
  for(const r of [31.5,48.45]){
   const p=at(a,r,.028),q=at(b,r,.028);
   beam(j%2?pearl:safety,p,q,.84,.047);
   const v=bendPoint(end,r>40,j),w=bendPoint(end,r>40,j+1);
   beam(j%5<3?pearl:safety,v,w,barrierWidth,.924);
   if(r>40 && j%3===0)beam(frame,v,[v[0],2.339,v[2]],.104);
  }
 }
}
// Glazed pit lane suites, ribbed garage doors, cantilevered gallery and floodlight gantries.
const azure=part('low-e windows',glass),darkGlass=part('shadow glass',[.018,.037,.055,.077,.73]),stone=part('limestone',concrete);
for(let z of [18,115,212]){
 box(azure,[-18.881,5.563,z],[.24,2.609,67.82]);
 box(stone,[-18.411,4.196,z],[2.6,.284,68.494]);
 box(pearl,[-23.948,7.313,z],[15.16,.301,70.527]);
 box(safety,[-16.359,7.263,z],[.093,.251,70.444]);
 box(strip,[-16.565,7.14,z],[.11,.067,69.02]);
 for(let i=0;i<23;i++){
  const q=z-32.98+3*i;
  box(edge,[-18.69,5.45,q],[.129,3.057,.117]);
  if(i%3===0)box(darkGlass,[-18.746,5.633,q+1],[.047,2.253,1.937]);
  beam(frame,[-18.676,6.211,q],[-16.577,7.19,q],.088);
  beam(chrome,[-17.22,4.282,q],[-17.22,5.203,q],.057);
 }
 for(let h of [4.57,4.91,5.21])box(chrome,[-17.21,h,z],[.039,.041,67.27]);
 for(let j=0;j<10;j++){
  const q=z-30.44+j*6.767;
  box(j%3===0?recess:tubes,[-18.955,1.892,q],[.245,3.67,6.155]);
  box(pearl,[-18.683,1.918,q-3.235],[.72,3.81,.386]);
  box(safety,[-18.296,1.209,q-3.235],[.057,2.427,.389]);
  box(strip,[-18.543,3.813,q],[.294,.052,4.364]);
  for(let k=0;k<9;k++)box(edge,[-18.801,.415*k+.143,q],[.05,.033,6.128]);
  box(darkGlass,[-18.755,2.293,q],[.063,.5,5.229]);
 }
 for(let j=0;j<8;j++){
  const q=z-30.76+j*8.48;
  pipe(edge,[-18.743,7.292,q],[-18.743,9.926,q],.027,.026,6);
  for(const s of sides)grid(j%3?safety:pearl,10,1,(u,v)=>[-18.74+.21*sin(8*u)*u,9.68-v*.841-.18*u,q+u*1.754],mul(X,s));
 }
}
for(let z=92;z<156;z+=4){
 for(const x of [-7.538,7.538]){
  beam(edge,[x,4.001,z],[.864*x,5.112,z],.109);
  box(strip,[x*.751,4.982,z],[1.962,.065,.132]);
  if(z%8===0)box(redLed,[x,1.294,z],[.086,.204,.206]);
 }
 box(edge,[0,5.0,z],[15.853,.128,.144]);
}
for(let x of [-7.81,7.81]){
 box(tubes,[x,5.872,124],[.168,.995,64]);
 box(safety,[x,6.393,124],[.183,.105,64]);
}
box(frame,[0,5.699,91.928],[16.21,1.417,.218]);
box(strip,[0,4.984,91.752],[15.694,.055,.115]);
// Reflective racing pennants and tapered LED guidance on the tunnel portal.
for(const s of sides){
 for(let j=0;j<3;j++)beam(j===2?safety:pearl,[s*(2.7+j*.72),5.27,91.795],[s*(3.16+j*.72),6.05,91.795],.264,.046,Z);
 for(let j=0;j<4;j++)box(redLed,[s*(5.28+j*.63),5.66,91.794],[.44,.095,.028]);
}
for(const z0 of [20,310,535,819,958]){
 for(let j=0;j<4;j++){
  const x=11.15,z=z0+j*8.583;
  const h=6.1-.14*j;
  const banner=j%2===1?pearl:safety, logo=j%2===1?safety:pearl;
  pipe(tubes,[x,0,z],[x,h,z],.055,.034,9);
  const sheet=(u,v,offset=0)=>[x+u*1.026,h-.076-3.92*v-.281*pow(u,4)-.107*u+.44*u*v,z+.23*sin(u*5.24+v*2.9)*u+offset];
  for(const s of sides)grid(banner,17,11,(u,v)=>sheet(u,v),mul(Z,s));
  for(let k=0;k<3;k++) grid(logo,12,2,(u,v)=>sheet(.117+.77*u,.2+.072*k-.111*u+.038*v,-.016),mul(Z,-1));
 }
}
world.save('alpine');
