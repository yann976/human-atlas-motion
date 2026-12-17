import * as T from 'three';
import type {Joint,PartSpec} from './motion-data';
import {joints} from './motion-data.ts';
import {discs,extensorWeight,type Pose} from './motion-rig.ts';
import type {Models} from './motion-view';
import {withThoracicOrigins} from './neck-reconstruction.ts';
import {ids,neck,chest,ribKeys} from './motion-skeleton.ts';

// Use triangle distance rather than the nearest mesh vertex: decimated long
// bones have sparse vertices even where a tendon touches a large flat face.
type Face=T.Triangle&{rib?:string};
type Tree={box:T.Box3;faces:Face[];children?:[Tree,Tree];rib?:string};
function build(faces:Face[]):Tree{
 const box=new T.Box3();
 for(const f of faces)box.expandByPoint(f.a).expandByPoint(f.b).expandByPoint(f.c);
 const rib=faces[0].rib&&faces.every(f=>f.rib===faces[0].rib)?faces[0].rib:undefined;
 if(faces.length<14)return {box,faces,rib};
 const s=box.getSize(new T.Vector3());
 const k=s.x>s.y&&s.x>s.z?'x':s.y>s.z?'y':'z';
 const centre=(f:T.Triangle)=>f.a[k]+f.b[k]+f.c[k];
 faces.sort((a,b)=>centre(a)-centre(b));
 const mid=faces.length>>1;
 return {box,faces:[],rib,children:[build(faces.slice(0,mid)),build(faces.slice(mid))]};
}
const closest=new T.Vector3();
function distance(tree:Tree,p:T.Vector3,best=Infinity):number{
 if(tree.box.distanceToPoint(p)>=best)return best;
 if(tree.children){
  const [a,b]=tree.children;
  return a.box.distanceToPoint(p)<b.box.distanceToPoint(p)
   ?distance(b,p,distance(a,p,best)):distance(a,p,distance(b,p,best));
 }
 for(const f of tree.faces)best=Math.min(best,f.closestPointToPoint(p,closest).distanceTo(p));
 return best;
}
const shoulderOrigins=new Set(ids([...neck,...chest,3309]));
// Query one tree per side, retaining the two closest *different* ribs.
// A branch belonging to the nearest rib only needs to improve first place.
interface RibPair {a:string;b:string;first:number;second:number}
function closestRibs(tree:Tree,p:T.Vector3,pair:RibPair){
 const limit=tree.rib===pair.a||pair.first<.001?pair.first:pair.second;
 if(tree.box.distanceToPoint(p)>=limit)return;
 if(tree.children){
  const [a,b]=tree.children;
  const first=a.box.distanceToPoint(p)<b.box.distanceToPoint(p);
  closestRibs(first?a:b,p,pair);
  closestRibs(first?b:a,p,pair);
  return;
 }
 for(const f of tree.faces){
  const key=f.rib!,d=f.closestPointToPoint(p,closest).distanceTo(p);
  if(d<pair.first){
   if(key!==pair.a){pair.b=pair.a;pair.second=pair.first;}
   pair.a=key;pair.first=d;
  }else if(key!==pair.a&&d<pair.second){pair.b=key;pair.second=d;}
 }
}
function appendFaces(list:Face[],g:T.BufferGeometry,rib?:string){
 const pos=g.getAttribute('position'),index=g.getIndex()!.array;
 const v=Array.from({length:pos.count},(_,j)=>new T.Vector3().fromBufferAttribute(pos,j));
 for(let j=0;j<index.length;j+=3){
  const face:Face=new T.Triangle(v[index[j]],v[index[j+1]],v[index[j+2]]);
  if(rib)face.rib=rib;
  list.push(face);
 }
}
function surfaces(parts:PartSpec[],models:Models,ribsOnly:boolean){
 const groups=new Map<string,Face[]>();
 for(const part of parts){
  if(part.roles[0]!=='骨骼'||part.reference)continue;
  part.ids.forEach((id,i)=>{
   const key=part.drivers![i]??part.drivers![0];
   if(ribsOnly&&!ribKeys.includes(key)||key==='vertebrae'&&!shoulderOrigins.has(id))return;
   const group=ribsOnly?(ribKeys.indexOf(key)<12?'right':'left'):key;
   const list=groups.get(group)??[];
   appendFaces(list,models.get(id)!,ribsOnly?key:undefined);
   groups.set(group,list);
  });
 }
 return new Map(Array.from(groups,([key,list])=>[key,build(list)]));
}
interface Influence {a:string;b:string;weight:number}
const columnLevels=[...discs.躯干,...discs.颈部];
function spineWeights(levels:number[][],y:number):Influence{
 const height=y*1000;
 const next=levels.findIndex(([v])=>v>=height);
 if(next===-1)return {a:`s${levels.length-1}`,b:'base',weight:0};
 const base=next?levels[next-1][0]:levels[0][0]-25;
 return {a:next?`s${next-1}`:'base',b:`s${next}`,weight:T.MathUtils.smoothstep(height,base,levels[next][0])};
}
function influence(trees:Map<string,Tree>,drivers:string[],point:T.Vector3):Influence{
 const pair={first:Infinity,second:Infinity,a:'base',b:'base'};
 if(drivers[0]==='ribs')closestRibs(trees.get(point.x>0?'left':'right')!,point,pair);
 else for(const key of drivers){
  const d=distance(trees.get(key)!,point,pair.second);
  if(d<pair.first){pair.second=pair.first;pair.b=pair.a;pair.first=d;pair.a=key;}
  else if(d<pair.second){pair.second=d;pair.b=key;}
 }
 const {a,b,first,second}=pair;
 // Preserve attachment zones. Blend only free muscle tissue between bones.
 const weight=first<.001||!Number.isFinite(second)?0:first**2/(first**2+second**2);
 return {a,b,weight};
}

// Diffuse free weights along the surface rather than across nearby folds.
// Vertices at the attachment itself remain pinned throughout smoothing.
function smooth(skin:Influence[],drivers:string[],indices:ArrayLike<number>){
 const values=skin.map(s=>s.b===drivers[1]?s.weight:1-s.weight);
 const fixed=skin.map(s=>s.weight===0);
 const neighbours=skin.map(()=>new Set<number>());
 for(let i=0;i<indices.length;i++){
  const a=indices[i],b=indices[i%3===2?i-2:i+1];
  neighbours[a].add(b);neighbours[b].add(a);
 }
 for(let pass=0;pass<12;pass++){
  for(let i=0;i<values.length;i++){
   if(fixed[i]||!neighbours[i].size)continue;
   let total=0;
   for(const j of neighbours[i])total+=values[j];
   values[i]=.4*values[i]+.6*total/neighbours[i].size;
  }
 }
 skin.forEach((s,i)=>{s.a=drivers[0];s.b=drivers[1];s.weight=values[i];});
}

// BodyParts3D packages the hand intrinsics in three sets. Reconnect duplicate
// seam vertices for component detection only, preserving the original faces.
const handCache=new WeakMap<T.BufferGeometry,T.BufferGeometry[]>();
function handComponents(source:T.BufferGeometry,id:string){
 const cached=handCache.get(source);
 if(cached)return cached;
 const v=source.getAttribute('position'),faces=source.index!.array;
 const parent=Array.from({length:v.count},(_,i)=>i),seen=new Map<string,number>();
 const root=(i:number):number=>parent[i]===i?i:parent[i]=root(parent[i]);
 for(let i=0;i<v.count;i++){
  const key=`${v.getX(i)},${v.getY(i)},${v.getZ(i)}`;
  parent[i]=seen.get(key)??i;seen.set(key,parent[i]);
 }
 for(let i=0;i<faces.length;i++)parent[root(faces[i])]=root(faces[i-i%3]);
 const groups=new Map<number,number[]>();
 for(let i=0;i<faces.length;i++){
  const key=root(faces[i]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key)!.push(faces[i]);
 }
 // The largest connected bellies are ordered from radial to ulnar. Tiny
 // detached fragments (including tendon tips) follow the nearest belly.
 const count=id==='FJ1511'?3:4;
 const clusters=[...groups.values()].map(indices=>{
  const box=new T.Box3();
  for(const i of indices)box.expandByPoint(new T.Vector3().fromBufferAttribute(v,i));
  return {indices,box,centre:box.getCenter(new T.Vector3())};
 }).sort((a,b)=>b.indices.length-a.indices.length);
 const main=clusters.slice(0,count).sort((a,b)=>a.centre.x-b.centre.x);
 for(const fragment of clusters.slice(count)){
  const nearest=main.reduce((a,b)=>a.box.distanceToPoint(fragment.centre)<b.box.distanceToPoint(fragment.centre)?a:b);
  nearest.indices.push(...fragment.indices);
 }
 const result=main.map(({indices})=>{
  const map=new Map<number,number>(),xyz:number[]=[];
  const index=indices.map(i=>{
   if(!map.has(i)){map.set(i,map.size);xyz.push(v.getX(i),v.getY(i),v.getZ(i));}
   return map.get(i)!;
  });
  return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(xyz,3)).setIndex(index);
 });
 handCache.set(source,result);
 return result;
}
// Rest weights depend on the source mesh and regional bone drivers, not
// on a course's keyframes. Never share mutable positions between players.
const weights=new WeakMap<T.BufferGeometry,Map<Joint,Influence[]>>();
const tractPelvisWeight=(y:number)=>T.MathUtils.smoothstep(y,.84,.98);
export function rigParts(joint:Joint,parts:PartSpec[],models:Models,linked=false){
 const levels=discs[joint];
 let trees:Map<string,Tree>|undefined;
 return parts.flatMap(part=>part.ids.map((id,i)=>{
  const original=models.get(id)!;
  const reconstructed=joint==='颈部'&&(id==='FJ1538'||id==='FJ1538M');
  const source=reconstructed?withThoracicOrigins(original,id.endsWith('M')):
   part.bundle===undefined?original:handComponents(original,id)[part.bundle];
  const rest=source.getAttribute('position');
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',rest.clone());
  geometry.setIndex(source.index!.clone());
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({roughness:.72}));
  const drivers=joint==='骨盆'&&part.drivers!.length>1?[id.endsWith('M')?'left':'right','pelvis']:part.drivers!;
  const calf=/^(跟腱|比目鱼肌|腓肠肌|跖肌)/.test(part.name);
  const upperArm=/^肱[二三]头肌/.test(part.name);
  const triceps=part.name.startsWith('肱三头肌');
  const longHand=joint==='手指'||joint==='拇指'||joint==='腕关节';
  const humeral=/^(桡侧腕|尺侧腕屈肌肱骨头|掌长肌|指伸肌|小指伸肌)/.test(part.name)||id==='FJ1472'||id==='FJ1475';
  const ulnar=/^(尺侧腕|指深屈肌|示指伸肌|拇长伸肌|拇长展肌)/.test(part.name);
  const acrossKnee=joint==='髋关节'&&/^(股直肌|股二头肌|半腱肌|半膜肌|缝匠肌|股薄肌|髂胫束)/.test(part.name);
  const rigid=part.roles[0]==='骨骼';
  const p=new T.Vector3(),q=new T.Vector3();
  const cached=rigid||levels?undefined:weights.get(source)?.get(joint);
  if(!rigid&&!levels&&!cached)trees??=surfaces(parts,models,joint==='胸廓');
  const skin=rigid?[]:cached??Array.from({length:rest.count},(_,j)=>{
   p.fromBufferAttribute(rest,j);
   // The first thoracic transverse process rises above the C7 pivot.
   // Keep all six origins fixed, then blend into the native neck weights.
   if(reconstructed&&j>=original.getAttribute('position').count&&p.y<1.466){
    return {a:'base',b:'s0',weight:T.MathUtils.smoothstep(p.y,1.451,1.466)};
   }
   if(joint==='胸廓'){
    const rib=influence(trees!,drivers,p);
    if(part.name!=='膈肌')return rib;
    const medial=1-T.MathUtils.smoothstep(Math.abs(p.x),.048,.12);
    const dome=T.MathUtils.smoothstep(p.y,1.13,1.26)*medial;
    return {a:p.z<-.03?'base':rib.a,b:'dome',weight:dome};
   }
   if(part.name==='前锯肌'){
    // At the medial scapular border the rib cage is also in direct contact.
    // Distinguish the posterior insertion from anterior rib origins.
    return {a:'base',b:'blade',weight:1-T.MathUtils.smoothstep(p.z,-.079,-.014)};
   }
   if(calf){
    // Both sides of their shared aponeurosis must have the same motion.
    // Only the calcaneal end is rigid with the foot, not the whole tendon.
    return {a:'foot',b:'base',weight:T.MathUtils.smoothstep(p.y,.052,.163)};
   }
   if(joint==='肩关节'&&upperArm){
    if(p.y<1.19)return {a:'fore',b:'arm',weight:T.MathUtils.smoothstep(p.y,part.name.startsWith('肱三头肌')?1.115:1.085,1.19)};
    return {a:'arm',b:'blade',weight:id==='FJ1477'||id==='FJ1480'?0:T.MathUtils.smoothstep(p.y,1.29,1.38)};
   }
   if(part.name==='髂胫束'||part.name==='阔筋膜张肌'){
    return {a:'thigh',b:'base',weight:tractPelvisWeight(p.y)};
   }
   if(acrossKnee){
    const end=part.name==='缝匠肌'?.964:part.name==='股直肌'?.93:.828;
    return {a:'thigh',b:'base',weight:id==='FJ1444'?0:T.MathUtils.smoothstep(p.y,end-.19,end)};
   }
   if((['手指','拇指'].includes(joint)&&p.y>.883)||(joint==='足趾'&&p.y>.08))return {a:'base',b:drivers[1],weight:0};
   return levels?spineWeights(levels,p.y):influence(trees!,drivers,p);
  });
  if(!rigid&&!levels&&!cached){
   if(drivers.length===2&&!calf&&!upperArm&&!acrossKnee&&part.name!=='阔筋膜张肌')smooth(skin,drivers,source.index!.array);
   // The superficial insertion follows the iliotibial tract, not the
   // nearest bone. Preserve direct femoral and pelvic attachments.
   if(joint==='髋关节'&&part.name==='臀大肌'){
    const faces:Face[]=[];
    appendFaces(faces,models.get('FJ1423')!);
    const tract=build(faces);
    skin.forEach((s,j)=>{
     if(s.weight===0||s.weight===1)return;
     p.fromBufferAttribute(rest,j);
     const d=distance(tract,p,.018);
     const contact=1-T.MathUtils.smoothstep(d,.003,.018);
     s.weight=T.MathUtils.lerp(s.weight,1-tractPelvisWeight(p.y),contact);
    });
   }
   const regions=weights.get(source)??new Map<Joint,Influence[]>();
   regions.set(joint,skin);weights.set(source,regions);
  }
  const position=geometry.getAttribute('position');
  // With combined trunk and shoulder motion, the thorax is no longer a
  // rigid parent: each vertebral or rib origin follows its own level.
  const columnSkin=linked&&!rigid&&(levels||joint==='肩关节'||joint==='肩胛带')?skin.map((_,i)=>{
   const {a,b,weight}=spineWeights(columnLevels,rest.getY(i));
   if(rest.getY(i)>1.543)return {a:'column'+(columnLevels.length-1),b:'skull',weight:T.MathUtils.smoothstep(rest.getY(i),1.543,1.558)};
   const key=(s:string)=>s==='base'?'sacrum':'column'+s.slice(1);
   return {a:key(a),b:key(b),weight};
  }):null;
  // In the flexed-knee hip rotation demonstration, pre-pose the distal
  // attachments in the thigh frame before applying the hip transform.
  const kneeBinding=part.name==='髂胫束'?[.44,.55] as [number,number]:
   acrossKnee?joints.膝关节.parts.find(t=>t.ids.includes(id))?.binding:undefined;
  const knee=joints.膝关节;
  const kneeWeights=kneeBinding?Array.from({length:rest.count},(_,j)=>{
   const v=new T.Vector3().fromBufferAttribute(rest,j);
   return kneeBinding==='quadriceps'?extensorWeight(v.y):Array.isArray(kneeBinding)?1-T.MathUtils.smoothstep(v.y,...kneeBinding):0;
  }):null;
  const centre=joints[joint].pivot;
  const blendRotation=joint==='肩关节'||joint==='髋关节'||joint==='前臂';
  const mix=new T.Quaternion(),offset=new T.Vector3();
  function apply(pose:Pose){
   if(rigid){
    mesh.matrixAutoUpdate=false;
    mesh.matrix.copy(pose[drivers[i]??drivers[0]]);
    mesh.matrixWorldNeedsUpdate=true;
    return;
   }
   const rotations:Record<string,T.Quaternion>={},centres:Record<string,T.Vector3>={};
   const bend=kneeWeights?new T.Quaternion().setFromRotationMatrix(pose.thigh.clone().invert().multiply(pose.shin)):null;
   if(blendRotation)for(const [key,m] of Object.entries(pose)){
    rotations[key]=new T.Quaternion().setFromRotationMatrix(m);
    centres[key]=centre.clone().applyMatrix4(m);
   }
   for(let j=0;j<skin.length;j++){
    const {a,b,weight}=skin[j];
    p.fromBufferAttribute(rest,j);
    if(pose.sacrum&&columnSkin&&(levels||a==='vertebrae'||a==='base')){
     const level=columnSkin[j];
     q.copy(p).applyMatrix4(pose[level.a]);
     if(level.weight)q.lerp(offset.copy(p).applyMatrix4(pose[level.b]),level.weight);
     if(!levels&&weight)q.lerp(p.applyMatrix4(pose[b]),weight);
     position.setXYZ(j,q.x,q.y,q.z);continue;
    }
    // A flexed elbow or knee in a linked movement changes the proximal
    // attachment frame even when only the forearm or ankle is rotating.
    if(longHand&&pose.ulna&&p.y>.868){
     const y=p.y;
     const proximal=humeral?pose.arm:ulnar?pose.ulna:pose.radius;
     const w=T.MathUtils.smoothstep(y,.898,humeral?1.094:1.035);
     const origin=q.copy(p).applyMatrix4(proximal);
     const wrist=joint==='腕关节'?pose.hand:pose.base;
     const distal=offset.copy(p).applyMatrix4(wrist);
     p.applyMatrix4(pose.radius).lerp(distal,1-T.MathUtils.smoothstep(y,.868,.9)).lerp(origin,w);
     position.setXYZ(j,p.x,p.y,p.z);continue;
    }
    if(joint==='足趾'&&pose.shin&&p.y>.055){
     p.lerp(q.copy(p).applyMatrix4(pose.shin),T.MathUtils.smoothstep(p.y,.055,.12));
     position.setXYZ(j,p.x,p.y,p.z);continue;
    }
    if(joint==='肩关节'&&triceps&&pose.ulna&&a==='fore'){
     q.copy(p).applyMatrix4(pose.arm);
     p.applyMatrix4(pose.ulna).lerp(q,weight);
     position.setXYZ(j,p.x,p.y,p.z);continue;
    }
    if(joint==='前臂'&&pose.arm&&part.name==='旋前圆肌肱骨头'&&p.y>1.055){
     const w=T.MathUtils.smoothstep(p.y,1.055,1.12);
     q.copy(p).applyMatrix4(pose.arm);
     offset.copy(p).applyMatrix4(pose[b]);
     p.applyMatrix4(pose[a]).lerp(offset,weight).lerp(q,w);
     position.setXYZ(j,p.x,p.y,p.z);continue;
    }
    if(joint==='前臂'&&pose.arm&&upperArm){
     if(p.y<1.19){
      const w=T.MathUtils.smoothstep(p.y,1.085,1.19);
      q.copy(p).applyMatrix4(pose.arm);
      p.applyMatrix4(pose.radius).lerp(q,w);
     }else{
      const w=T.MathUtils.smoothstep(p.y,1.29,1.38);
      q.copy(p).applyMatrix4(pose.blade);
      p.applyMatrix4(pose.arm).lerp(q,w);
     }
     position.setXYZ(j,p.x,p.y,p.z);continue;
    }
    if(pose.femur&&p.y>.33&&/^(腓肠肌|跖肌)/.test(part.name)){
     const w=T.MathUtils.smoothstep(p.y,.33,.47);
     p.lerp(q.copy(p).applyMatrix4(pose.femur),w);
     position.setXYZ(j,p.x,p.y,p.z);continue;
    }
    if(kneeWeights&&bend&&p.y<=.63){
     p.sub(knee.pivot).applyQuaternion(mix.identity().slerp(bend,kneeWeights[j])).add(knee.pivot);
     p.applyMatrix4(pose.thigh);
     position.setXYZ(j,p.x,p.y,p.z);
     continue;
    }
    if(blendRotation&&weight&&a!=='fore'){
     // Linear position blending collapses tissue when the arm goes overhead.
     mix.slerpQuaternions(rotations[a],rotations[b],weight);
     p.sub(centre).applyQuaternion(mix).add(offset.lerpVectors(centres[a],centres[b],weight));
    }else{
     if(weight)q.copy(p).applyMatrix4(pose[b]);
     p.applyMatrix4(pose[a]);
     if(weight)p.lerp(q,weight);
    }
    position.setXYZ(j,p.x,p.y,p.z);
   }
   position.needsUpdate=true;
   // A reconstructed surface computes normals and bounds on the joined mesh.
   if(mesh.geometry===geometry){geometry.computeVertexNormals();geometry.computeBoundingSphere();}
  }
  return {id,mesh,part,apply};
 }));
}
