// Measured on the same canvas that will draw the finished plate. Keep
// 24 px clear of the inner stripes on both sides, even with fallback fonts.
export const titleWidth=922;
export function fitGantry(ctx,title,family='Inter, Arial, sans-serif'){
 const caps=title.toUpperCase(),letters=Array.from(caps);
 let label=caps,width=0;
 for(let size=100;size>=48;size-=2){
   ctx.font='bold '+size+'px '+family;
   for(const gap of (size===100?[' ','\u200a','']:[''])){
     label=letters.join(gap);
     const m=ctx.measureText(label);
     width=Math.max(m.width,2*Math.max(m.actualBoundingBoxLeft||0,m.actualBoundingBoxRight||0));
     if(width<=titleWidth)return {label,width,size};
   }
 }
 return {label,width,size:48};
}

// Profiles 1..6 refer to the offline table in web/surface.mjs. One byte
// per resident vertex avoids a separate batch for each kind of stone.
export function surfaceBuffer(count,runs=[]){
 const result=new Uint8Array(count);
 for(let j=0;j<runs.length;j+=2)result.fill(runs[j+1],runs[j],runs[j+2]??count);
 return result;
}
export function shadeLand(shader,detail){
 shader.uniforms.uLandDetail=detail;
 shader.vertexShader='attribute float terrainProfile; varying float vTerrain;\n'+shader.vertexShader
   .replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vTerrain=terrainProfile;
    // Project steep faces vertically instead of stretching ground UVs.
    if(abs(normal.y)<.61){
      float along=abs(normal.x)>abs(normal.z)?position.z:position.x;
      vMapUv=vec2(along,position.y)*.39;
    }
   `);
 shader.fragmentShader='uniform float uLandDetail; varying float vTerrain;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    // Baked shade and weathering still work with the extra layers disabled.
    vec2 q=vMapUv;
    float closeRange=1.-smoothstep(10.,63.,length(vViewPosition));
    vec2 field=q;
    float family=floor(vTerrain+.5);
    if(family==3.)field*=vec2(2.54,.092); // grain along timber
    if(family==1.)field*=vec2(.36,1.62); // layered rock
    if(family==2.)field*=.51;             // scrub
    if(family==5.)field*=vec2(.37,.04);  // runoff on metal
    float grain=texture2D(map,field).g-.775;
    float shade=.845+grain*(.27+.17*closeRange);
    if(uLandDetail>.5){
      float wash=texture2D(map,q*vec2(.012,.017)).r-.775;
      shade+=wash*.21;
      if(family==1.){
        float band=sin(19.*q.y+.67*wash+2.*grain);
        shade+=closeRange*(.034*band+.14*grain);
      }
      if(family==2.)shade+=.17*wash;
      if(family==4.)shade-=.15*grain; // porous limewash
      if(family==5.)shade-=.09*grain;
      if(family==6.)shade+=.17*grain;
    }
    diffuseColor.rgb*=shade;
   `);
}

// Linear water colours, world-space ripple frequency and slope amplitude.
// z and pitch match the pile lights in the waterfront generator. Suppress
// the glow at unlit piles and outside the actual promenade.
// Wind is expressed in WebGL's reflected Z basis. xy points downwind,
// z sets lateral frequency and w sets propagation speed in cycles/s.
export const waters={
 alpine:{shallow:[.105,.335,.273],deep:[.016,.145,.179],sea:[.16,.048,0,0],wind:[.96,-.28,.81,.038]},
 cape:{shallow:[.056,.428,.395],deep:[.009,.167,.258],sea:[.082,.125,0,0],wind:[.8,-.6,.39,.063]},
 harbour:{shallow:[.038,.144,.134],deep:[.028,.088,.129],sea:[.29,.072,211,7.4],wind:[.96,-.28,.84,.064]},
 marina:{shallow:[.018,.123,.147],deep:[.009,.038,.086],sea:[.21,.062,279,8.8],wind:[.8,-.6,.7,.044]}
};

// Analytic periodic derivatives. The same filtered field serves every
// shore, at a cost of 85 KiB including mips and no downloaded textures.
export function rippleSlopes(size){
 const pixels=new Uint8Array(size*size*4);
 const waves=[[1,3,.43],[2,-5,.26],[3,7,.14],[-7,11,.11],[9,-14,.06],[13,19,.04]];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   let a=0,b=0;
   for(const [i,j,weight] of waves){
     const h=weight*Math.cos((i*x+j*y)*2*Math.PI/size)/Math.hypot(i,j);
     a+=h*i;b+=h*j;
   }
   const offset=4*(x+y*size);
   pixels[offset]=Math.round(127.5+120*a);
   pixels[offset+1]=Math.round(127.5+120*b);
   pixels[offset+2]=pixels[offset+3]=255;
 }
 return pixels;
}

// Keep the Lambert shadow pass, colour transform and fog. The flat sheet's
// position never moves, including where two material groups meet.
export function shadeWater(shader,uniforms){
 Object.assign(shader.uniforms,uniforms);
 shader.vertexShader='varying vec3 vWaterPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vWaterPos=(modelMatrix*vec4(position,1.)).xyz;`);
 shader.fragmentShader=`
   varying vec3 vWaterPos;
   uniform sampler2D uRipple;
   uniform vec3 uShoal,uDeep,uHorizon,uSky,uKey,uSun;
   uniform vec4 uSea,uWindField;
   uniform float uWaterClock,uWaterDetail,uRain;
 `+shader.fragmentShader.replace('#include <color_fragment>',`
   float depth=vColor.r;
   float wind=vColor.g;\n   float variation=vColor.b-.5;
   vec3 bed=mix(uShoal,uDeep,smoothstep(.0,1.,depth+variation*.13));
   bed*=.70+.30*smoothstep(.0,.085,depth);
   diffuseColor.rgb=bed*(1.+variation*.24);
 `).replace('#include <opaque_fragment>',`
   vec3 eye=cameraPosition-vWaterPos;
   float dist=max(length(eye),.01);
   eye/=dist;
   float detail=1.-smoothstep(24.,145.,dist);
   vec2 slope=vec2(0.);
   if(uWaterDetail>.5){
     vec2 along=uWindField.xy,across=vec2(-along.y,along.x);
     vec2 p=vec2(dot(vWaterPos.xz,across)*uWindField.z,dot(vWaterPos.xz,along))*uSea.x;
     float phase=uWaterClock*uWindField.w;
     vec2 chop=texture2D(uRipple,p+vec2(.24,-1.)*phase).rg*2.-1.;
     // One filtered sample on phones. Secondary waves and impact rings
     // use the same program and disappear first under sustained load.
     if(uWaterDetail>1.5){
       vec2 back=texture2D(uRipple,p.yx*1.81+vec2(-.83,.52)*phase).rg*2.-1.;
       chop+=vec2(back.y,back.x)*(.15+.24*wind);
       if(uRain>0.){
         vec2 cell=vWaterPos.xz*1.81;
         vec2 seed=fract(floor(cell)*vec2(.337,.681));
         float age=fract(dot(seed,seed.yx+2.71)+uWaterClock*2.84);
         vec2 offset=fract(cell)-.4-.2*seed;
         float ring=1.-smoothstep(.02,.09,abs(length(offset)-age*.41));
         chop+=offset*ring*(1.-age)*6.*uRain;
       }
     }
     slope=(along*chop.y+across*chop.x)*uSea.y*detail*(.19+.81*wind)*(.62+.38*depth);
   }
   vec3 N=normalize(vec3(slope.x,1.,slope.y));
   vec3 R=reflect(-eye,N);
   float grazing=1.-clamp(dot(eye,N),0.,1.);
   float fresnel=.047+.66*grazing*grazing*grazing*grazing;
   vec3 env=mix(uHorizon*.52,uSky,.14+.81*clamp(R.y,0.,1.));
   // Broaden reflected sunlight smoothly at grazing distances.
   float shine=max(dot(R,uKey),0.);
   float spec=pow(shine,mix(32.,149.-43.*wind,detail));
   env+=uSun*spec*(.07+.66*detail);
   outgoingLight=mix(outgoingLight,env,fresnel);
   // The chalk shelf stays fixed. Flecks of foam gather where swell
   // meets exposed reef, without moving the collision or beach edge.
   if(uWaterDetail>.5 && uSea.y>.11){
     float shelf=smoothstep(.015,.105,depth)*(1.-smoothstep(.16,.46,depth));
     float foam=smoothstep(.017,.077,slope.x+.43*slope.y+.07*variation);
     outgoingLight=mix(outgoingLight,vec3(.64,.79,.75),shelf*foam*wind*.56);
   }
   if(uWaterDetail>.5 && uSea.w>0.){
     float phase=(uSea.z-vWaterPos.z+slope.y*(14.+12.*wind))/uSea.w;
     float index=2.*floor(.5*phase+.5);
     float extent=uSea.z>240.?86.:61.;
     bool lit=uSea.z>240.?mod(index,8.)<3.:mod(index,6.)!=2.;
     if(lit&&index>=0.&&index<extent){
       float edge=1.-smoothstep(.52,1.,depth);
       float width=mix(.26,.108,detail);
       float streak=1.-smoothstep(.024,width,abs(phase-index));
       vec3 lamp=uSea.z>240.?vec3(.08,.33,.68):vec3(.65,.23,.05);
       float broken=clamp(.62+.5*variation+12.*slope.x,.09,1.);
       outgoingLight+=lamp*(streak*detail*edge)*broken;
     }
   }
   #include <opaque_fragment>
 `);
}
