// Offline material profiles for a shared scenery draw. The bake stores a
// vertex offset and profile number at each transition, no new draw groups.
// Explicit exceptions precede the mountain and metal families.
const surfaces=new Map();
for(const [profile,names] of [
 [1,['limestone','limestone bank','sandstone','shale','basalt','shingle','quay stone','stone lintel','stone','ochre']],
 [2,['ridge maquis','juniper','bank loam','root loam','bank turf','dirt','floor','rough verge']],
 [3,['bark','cedar','rail timber','timber','pile tide','oak root']],
 [4,['limewash','brick','brick shade','brick sun','mortar','concrete','plinth','buttermilk']],
 [5,['trestle patina','seam roof','rust','oxide','rust runoff','dock patina','blue steel','steel','vermilion']],
 [6,['stone damp','shingle wet','wet chalk','tide rock','damp base']],
 [7,['drain bed','verge gravel','gravel']],
 [8,['pine litter','maple litter','ochre leaf','leaf duff']],
 [9,['moss','foothill moss']],
 [10,['clay wash','dry wash','bank sage','bank straw']],
 [11,['salt line','chalk seam']]
])for(const name of names)surfaces.set(name,profile);

export function surfaceProfile(name,course){
 if(name==='floor')return course==='ember'?8:course==='cape'||course==='mesa'?10:2;
 return surfaces.get(name)??(name.startsWith('ridge')?1:name.startsWith('bark ')?3:0);
}

// A separate blue channel lets sheltered water keep its lakebed colour.
// Evaluate on the unsplit mesh, never once per shaded pixel.
export function waterTint(x,z){
 return .5+.23*Math.sin(.117*x+.041*z)+.17*Math.cos(.09*z-.037*x)+.09*Math.sin(.3*x-.136*z);
}

// Blend at authoring positions so adjacent batches agree at common edges.
// Preserve the paint, racing line and all emissive colours exactly.
export function terrainTint(profile,x,y,z,ny){
 if(profile===0||profile===5)return 1;
 const flat=Math.abs(ny);
 if(profile===1){
   // Break up repeated strata with broad weathered patches that remain
   // visible when the handheld renderer drops the detail texture.
   const bed=Math.sin(y*1.88+.33*Math.sin(x*.061+z*.093));
   const patch=Math.sin(x*.016+z*.027+y*.041)*Math.cos(z*.011-x*.023);
   return .81+.16*flat+.058*bed+.083*patch+.038*Math.sin(x*.08-z*.134+y*.31);
 }
 if(profile===2||profile>=7){
   // World coordinates keep the moisture and colour field continuous
   // across adjacent batches and at both detail levels. Bake it once so
   // phones still see the larger patches with the detail texture disabled.
   const broad=Math.sin(.041*x+.057*z)*Math.cos(.027*z-.024*x);
   const tuft=Math.sin(.174*x+.051*z+.8*broad)*Math.sin(.118*z-.035*x);
   const field=.105*broad+.087*tuft;
   const base=.86+.13*flat;
   if(profile===7)return base+field-.15*Math.max(0,Math.min(1,(.22-y)*2.6));
   if(profile===8)return base-.045+field+.066*Math.cos(.59*x-.47*z);
   if(profile===9)return base-.06+.54*field;
   if(profile===10)return base+.85*field+.051*Math.sin(.83*y+.27*z+.18*x+tuft);
   if(profile===11)return .97+.46*field;
   return base+field;
 }
 // A restrained contact gradient at the feet of facades and timber.
 const height=Math.max(0,Math.min(1,y/1.5));
 return (profile===6?.82:1)*(.79+.21*height*(2-height));
}
