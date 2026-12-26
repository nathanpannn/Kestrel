// Offline material profiles for a shared scenery draw. The bake stores a
// vertex offset and profile number at each transition, no new draw groups.
// Explicit exceptions precede the mountain and metal families.
const surfaces=new Map();
for(const [profile,names] of [
 [1,['limestone','limestone bank','sandstone','shale','basalt','shingle','quay stone','stone lintel','stone','ochre']],
 [2,['ridge maquis','juniper','moss','pine litter','foothill moss','bank loam','maple litter','root loam','bank turf','drain bed','ochre leaf','verge gravel','dirt','floor','gravel']],
 [3,['bark','cedar','rail timber','timber','pile tide']],
 [4,['limewash','brick','brick shade','brick sun','mortar','concrete','plinth','buttermilk']],
 [5,['trestle patina','seam roof','rust','oxide','rust runoff','dock patina','blue steel','steel','vermilion']],
 [6,['stone damp','shingle wet','wet chalk']]
])for(const name of names)surfaces.set(name,profile);

export function surfaceProfile(name){
 return surfaces.get(name)??(name==='ridge'||name.startsWith('ridge ')?1:name.startsWith('bark ')?3:0);
}

// Blend at authoring positions so adjacent batches agree at common edges.
// Preserve the paint, racing line and all emissive colours exactly.
export function terrainTint(profile,x,y,z,ny){
 if(profile===0||profile===5)return 1;
 const flat=Math.abs(ny);
 if(profile===1){
   const bed=Math.sin(y*1.88+.33*Math.sin(x*.061+z*.093));
   return .81+.16*flat+.078*bed+.045*Math.sin(x*.08-z*.134+y*.31);
 }
 if(profile===2){
   const hummock=Math.sin(.174*x+.051*z)*Math.sin(.118*z-.035*x);
   return .84+.14*flat+.12*hummock+.065*Math.cos(.047*x-.068*z);
 }
 // A restrained contact gradient at the feet of facades and timber.
 const height=Math.max(0,Math.min(1,y/1.5));
 return (profile===6?.82:1)*(.79+.21*height*(2-height));
}
