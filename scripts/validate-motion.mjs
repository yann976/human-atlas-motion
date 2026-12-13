import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {catalogue,joints,related,roleFor,shownRole} from '../app/motion-data.ts';
import {reading,measure,mechanics,angleText,partName} from '../app/motion-study.ts';
import {transforms,viewingDirection} from '../app/motion-rig.ts';
import {createRig} from '../app/motion-view.ts';
import {motionRange} from '../app/motion-range.ts';
import {roleColors} from '../app/motion-appearance.ts';
import {landmarks,muscleFunction} from '../app/muscle-guide.ts';
import {atlasGuides} from '../app/atlas-functions.ts';

const publicDir=new URL('../public/',import.meta.url);
const atlas=JSON.parse(await readFile(new URL('models/atlas.json',publicDir)));
const guides=atlasGuides(atlas);
for(const p of atlas.parts.filter(p=>p.system==='muscular'))assert(guides.get(p.id)?.summary,`Missing atlas function: ${p.name}`);
const required=new Set(Object.values(joints).flatMap(r=>r.parts.flatMap(p=>p.ids)));
const models=new Map();
for(const [chunk,c] of atlas.chunks.entries()){
 const parts=atlas.parts.filter(p=>p.chunk===chunk&&required.has(p.id));
 if(!parts.length)continue;
 const b=await readFile(new URL(c.url.slice(1),publicDir));
 for(const p of parts){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(b.buffer,b.byteOffset+p.positions,p.vertexCount*3),3));
  g.setIndex(new T.BufferAttribute(new Uint32Array(b.buffer,b.byteOffset+p.indices,p.indexCount),1));
  models.set(p.id,g);
 }
}
assert.equal(models.size,required.size);
let matched=0,distinct=0;
for(const [joint,{parts,actions}] of Object.entries(joints)){
 const pairs=parts.filter(p=>p.name.startsWith('左')&&p.roles[0]!=='骨骼')
  .map(left=>[left,parts.find(p=>p.name==='右'+left.name.slice(1))]).filter(([,right])=>right);
 if(!pairs.length)continue;
 for(const [index,action] of actions.entries()){
  const role=p=>shownRole(p,joint,index,false,false);
  const palette=roleColors(joint,models,role);
  for(const [left,right] of pairs){
   const same=role(left)===role(right);
   assert.equal(palette.get(left.name)===palette.get(right.name),same,`${joint} ${action.name}: ${left.name} / ${right.name}`);
   if(same)matched++;else distinct++;
  }
 }
}
assert(matched&&distinct);
console.log(`Bilateral colour checks: ${matched} same-role, ${distinct} different-role.`);
for(const [joint,group] of [
 ['肘关节',['肱二头肌长头','肱二头肌短头','肱肌']],
 ['肘关节',['肱三头肌长头','肱三头肌外侧头','肱三头肌内侧头']],
 ['膝关节',['股直肌','股外侧肌','股内侧肌','股中间肌']],
 ['肩胛带',['小菱形肌','大菱形肌']],
]){
 const pair=joint==='肩胛带'?[2,3]:[0,1];
 const palettes=pair.map(i=>roleColors(joint,models,p=>shownRole(p,joint,i,false,false)));
 for(const palette of palettes){
  assert.equal(new Set(group.map(n=>palette.get(n))).size,group.length,`${joint} needs distinct tones: ${group}`);
 }
 for(const name of group)assert.notEqual(palettes[0].get(name),palettes[1].get(name),`Role change: ${name}`);
}
const point=new T.Vector3(),rest=new T.Vector3();
let count=0;
const muscles=new Map(),learnable=new Set();
// Test directions against independent anatomical landmarks, not just the
// sign of a configured angle. World +Y is superior, +Z anterior, -X right.
function moved(joint,name,driver,xyz){
 const config=joints[joint],index=config.actions.findIndex(a=>a.name===name);
 const action=config.actions[index],from=action.reverse?action.max:0,to=action.max-from;
 const mark=new T.Vector3(...xyz).multiplyScalar(.001);
 return mark.clone().applyMatrix4(transforms(joint,index,to)[driver])
  .sub(mark.applyMatrix4(transforms(joint,index,from)[driver])).multiplyScalar(1000);
}
const ac=[-138,1420,-36],medial=[-67,1370,-96],inferior=[-88,1265,-93];
for(const [name,landmark,axis,sign,min] of [
 ['上提',ac,'y',1,45],['下降',ac,'y',-1,15],['前伸',medial,'x',-1,25],['后缩',medial,'x',1,25],
 ['上旋',inferior,'x',-1,50],['下旋',inferior,'x',1,50],['前倾',inferior,'z',-1,15],['后倾',inferior,'z',1,15],
 ['内旋',medial,'z',-1,8],['外旋',medial,'z',1,8],
]){
 const d=moved('肩胛带',name,'blade',landmark);
 assert(d[axis]*sign>min,`${name}: direction or excursion wrong (${d.toArray()})`);
}
for(const joint of ['肩胛带','肩关节']){
 for(const [i,act] of joints[joint].actions.entries()){
  for(const t of [0,.25,.5,.75,1]){
   const pose=transforms(joint,i,act.max*t);
   const mark=new T.Vector3(...ac).multiplyScalar(.001);
   assert(mark.clone().applyMatrix4(pose.clavicle).distanceTo(mark.applyMatrix4(pose.blade))<1e-6,`${act.name} AC separation`);
   if(joint==='肩关节'){
    const centre=joints[joint].pivot;
    assert(centre.clone().applyMatrix4(pose.arm).distanceTo(centre.clone().applyMatrix4(pose.blade))<1e-6,`${act.name} shoulder separation`);
   }
  }
 }
}
for(const n of ['前屈','外展'])assert(moved('肩关节',n,'arm',[-214,1118,-32]).y>480,`${n}: elbow should travel overhead`);
for(const [joint,side] of [['颈部','s6'],['胸椎','s11'],['腰椎','s4'],['躯干','s16']]){
 for(const [n,axis] of [['旋转','x'],['侧屈','x']]){
  const pos=[0,joint==='颈部'?1650:1450,80];
  assert(moved(joint,'左'+n,side,pos)[axis]>0&&moved(joint,'右'+n,side,pos)[axis]<0,`${joint} ${n} directions`);
 }
}
for(const {name,actions} of catalogue){
 const r=joints[name],rig=createRig(models,name);
 assert.deepEqual(r.actions.map(a=>a.name).sort(),actions.toSorted());
 const names=new Set(r.parts.map(p=>p.name));
 for(const p of r.parts)if(!['肌腱','骨骼','筋膜'].includes(p.roles[0])){
  assert(p.ids.length===1||['指浅屈肌','尺侧腕伸肌'].includes(p.name),`${name}: check merged muscle ${p.name}`);
  assert(landmarks(p.name)&&muscleFunction(p.name)?.every(s=>s.length>0),`No study guide: ${p.name}`);
  if(muscles.has(p.name))assert(p.ids.some(id=>muscles.get(p.name).includes(id)),`${p.name}: unrelated meshes share a muscle card`);
  muscles.set(p.name,p.ids);
  for(const act of r.actions)if(['主动肌','协同肌','稳定肌'].includes(roleFor(p,act)))learnable.add(p.name);
 }
 assert.equal(names.size,r.parts.length);
 assert.equal(new Set([...names].map(partName)).size,names.size);
 const ids=r.parts.flatMap(p=>p.ids);
  const keys=r.parts.flatMap(p=>p.ids.map(id=>`${id}:${p.bundle??''}`));
  assert.equal(new Set(keys).size,keys.length);
  for(const id of new Set(r.parts.filter(p=>p.bundle!==undefined).map(p=>p.ids[0]))){
   const slices=rig.parts.filter(({part})=>part.ids[0]===id);
   assert.equal(slices.reduce((n,{mesh})=>n+mesh.geometry.index.count,0),models.get(id).index.count,`${id}: lost faces`);
   assert.equal(guides.get(id).members.length,slices.length);
   let last=-Infinity;
   for(const {mesh} of slices){
    mesh.geometry.computeBoundingBox();
    const centre=mesh.geometry.boundingBox.getCenter(new T.Vector3()).x;
    assert(centre>last+.005,`${id}: incorrect radial-to-ulnar order`);
    last=centre;
   }
  }
 for(const [i,act] of r.actions.entries()){
  const tag=`${name} ${act.name}`;
   const roles=[...act.active,...act.assist,...act.opposed,...act.stable];
   for(const role of roles)assert(names.has(role),`${tag}: ${role}`);
   assert.equal(new Set(roles).size,roles.length,`${tag}: conflicting roles`);
   assert(measure(name,act.name)&&mechanics(name,act.name).context,tag);
  if(act.reverse)assert.equal(act.max,r.actions[i-1].max,tag);
  const range=motionRange(name,i,true);
  if(range.opposite!==undefined){
   const back=motionRange(name,range.opposite,true);
   assert.deepEqual([back.start,back.end,back.opposite,back.key],[range.end,range.start,i,range.key],tag);
  }
  if(range.canSplit){
   const single=motionRange(name,i,false);
   const returning=single.phase(true);
   assert.deepEqual([returning.index,single.pose(returning.from),returning.to,returning.reset],
    [range.opposite,range.pose(range.end),range.neutral,false],`${tag}: return must use opposite action on the same half-path`);
   for(const part of r.parts){
    assert.equal(shownRole(part,name,returning.index,returning.reset,false),
     shownRole(part,name,range.opposite,false,false),`${tag}: return role ${part.name}`);
   }
   assert.equal(single.start,range.neutral,tag);
   assert.equal(single.opposite,undefined,tag);
   assert.deepEqual(single.pose(single.end),range.pose(range.end),tag);
   if(range.split){
    const neutral=index=>{
     rig.apply(index,0,true);
     return rig.parts.filter(p=>p.part.roles[0]==='骨骼').flatMap(({mesh})=>{
      mesh.updateMatrixWorld(true);return mesh.matrixWorld.toArray();
     });
    };
    const a=neutral(range.positive),b=neutral(range.negative);
    assert(a.every((x,k)=>Math.abs(x-b[k])<1e-7),`${tag}: discontinuous neutral pose`);
   }
  }
  const start=[];
  let displacement=0,projected=0;
  const camera=viewingDirection(name,act.name).normalize();
  for(const t of [0,.25,.5,.75,1]){
   rig.apply(i,act.max*t);
   for(const [k,{mesh,part}] of rig.parts.entries()){
    mesh.updateMatrixWorld(true);
    const v=mesh.geometry.attributes.position;
    const original=models.get(ids[k]).attributes.position;
    if(!t)start.push(mesh.matrixWorld.clone());
    assert(Math.abs(mesh.matrixWorld.determinant()-1)<1e-6,`${tag}: invalid transformation`);
    for(let j=0;j<v.count;j++){
     point.fromBufferAttribute(v,j).applyMatrix4(mesh.matrixWorld);
     assert(Number.isFinite(point.lengthSq())&&point.lengthSq()<5,`${tag}: invalid vertex ${ids[k]}:${j}`);
      if(t===1&&act.name==='环转')assert(mesh.matrixWorld.elements.every((n,i)=>Math.abs(n-start[k].elements[i])<1e-6),`${tag}: path not closed`);
      if(t>0&&part.roles[0]==='骨骼'){
      rest.fromBufferAttribute(original,j).applyMatrix4(start[k]);
      const delta=point.sub(rest);
      displacement=Math.max(displacement,delta.length());
      projected=Math.max(projected,delta.addScaledVector(camera,-delta.dot(camera)).length());
     }
    }
   }
  }
  assert(displacement>.001,`${tag}: no visible movement`);
  assert(projected>displacement*.7,`${tag}: movement hidden along viewing axis`);
  if(name==='肩关节'&&act.name.endsWith('旋'))assert(projected>displacement*.95,tag);
  if(process.env.MOTION_AUDIT)console.log(tag,`${act.max}°`,`${(displacement*1000).toFixed(1)} mm`,`${Math.round(projected/displacement*100)}% projected`);
  count++;
 }
 if(name==='膝关节'){
  // Pairs of contact regions in the source mesh. Test both ends of the
  // extensor mechanism, fibular/tibial insertions and Achilles continuity.
  const checks=[
   [1394,3365,470,510],[1397,3365,470,520],[1394,1405,0,245],[1397,1405,0,245],
   [1405,3360,0,70],[1395,3366,400,438],[1444,3366,400,438],
   [1435,3387,380,435],[1436,3387,355,410],[1395,3152,810,860],[1435,3152,810,860],
   [1436,3152,810,860],[1433,3152,910,960],[1444,3365,620,750],
   ...[1433,1441,1442,1443].flatMap(id=>[[id,3381,444,480],[id,3387,390,430]]),
  ];
  for(const [i,a] of [[0,0],[0,50],[0,100],[0,r.actions[0].max],[2,r.actions[2].max],[3,r.actions[3].max]]){
   rig.apply(i,a);
   const points=new Map();
   for(const [k,{mesh}] of rig.parts.entries()){
    mesh.updateMatrixWorld(true);
    const v=mesh.geometry.attributes.position;
    points.set(ids[k],Array.from({length:v.count},(_,j)=>new T.Vector3().fromBufferAttribute(v,j).applyMatrix4(mesh.matrixWorld)));
   }
   for(const [source,target,lo,hi] of checks){
    const src=`FJ${source}`,dst=`FJ${target}`,vertices=points.get(dst);
    const indices=models.get(dst).index.array,ys=models.get(src).attributes.position;
    const triangle=new T.Triangle();
    let gap=Infinity;
    for(const [j,v] of points.get(src).entries()){
     if(ys.getY(j)*1000<lo||ys.getY(j)*1000>hi)continue;
     for(let k=0;k<indices.length;k+=3){
      triangle.set(vertices[indices[k]],vertices[indices[k+1]],vertices[indices[k+2]]);
      gap=Math.min(gap,triangle.closestPointToPoint(v,point).distanceTo(v));
     }
     if(gap<.001)break;
    }
    assert(gap<.001,`${src} → ${dst} separated by ${gap*1000} mm at ${r.actions[i].name} ${a}°`);
   }
  }
 }
}
assert.deepEqual(learnable,new Set(muscles.keys()),'Each muscle needs an active study link');
for(const [name,ids] of muscles){
 const links=related(name);
 assert(links.length,`Empty navigation: ${name}`);
 for(const l of links){
  const r=joints[l.joint],p=r.parts.find(p=>p.name===l.muscle);
  assert(p.ids.some(id=>ids.includes(id)),`Wrong muscle linked: ${name} → ${l.muscle}`);
  assert(['主动肌','协同肌','稳定肌'].includes(roleFor(p,r.actions[l.index])));
 }
}
assert(!related('股二头肌短头').some(l=>l.joint==='髋关节'));
const shoulderLink=related('肩胛下肌')[0];
assert.equal(joints[shoulderLink.joint].actions[shoulderLink.index].name,'内旋');
assert(!related('肱三头肌内侧头').some(l=>l.joint==='肩关节'));
assert(related('臀中肌').some(l=>l.joint==='骨盆'&&l.muscle==='右臀中肌'));
assert(moved('颞下颌关节','张口','jaw',[0,1500,65]).y< -15);
assert(moved('上颈椎','寰枢右旋转','head',[0,1590,70]).x< -30);
assert(moved('胸廓','吸气','dome',[0,1270,0]).y< -15);
assert(moved('胸廓','吸气','breast',[0,1270,110]).y>10);
for(const [joint,name] of [['肩关节','前屈'],['前臂','旋后'],['肘关节','屈肘']]){
 const r=joints[joint];
  for(const head of ['长头','短头'])assert(['主动肌','协同肌'].includes(roleFor(r.parts.find(p=>p.name==='肱二头肌'+head),r.actions.find(a=>a.name===name))));
}
for(const {joint,moves} of reading)for(const name of moves)assert(joints[joint].actions.some(a=>a.name===name));
for(const [joint,move,muscle,expected,loaded=false] of [
 ['肩关节','后伸','肱三头肌长头','协同肌'],['肩关节','后伸','肱三头肌外侧头','相关肌'],
 ['髋关节','伸展','股二头肌短头','相关肌'],['髋关节','伸展','股二头肌长头','主动肌'],
 ['肩关节','前屈','胸大肌胸肋部','相关肌'],['肩关节','前屈','胸大肌锁骨部','协同肌'],
 ['颈部','右旋转','左胸锁乳突肌','主动肌'],['颈部','右旋转','右胸锁乳突肌','拮抗肌'],
 ['肘关节','伸肘','肱二头肌长头','离心控制',true],['膝关节','屈膝','股直肌','离心控制',true],
 ['骨盆','左侧倾','右臀中肌','离心控制'],['肩胛带','后缩','小菱形肌','主动肌'],
]){
 const r=joints[joint];
 assert.equal(shownRole(r.parts.find(p=>p.name===muscle),joint,r.actions.findIndex(a=>a.name===move),false,loaded),expected,muscle);
}
assert.equal(guides.get('FJ1536').name,'大菱形肌');
assert.equal(guides.get('FJ1537').name,'小菱形肌');
assert.equal(angleText('前臂',80),'中立 0°');
for(const [i,segment] of [[4,0],[6,1],[8,2]]){
 const pose=transforms('手指',i,40);
 for(let j=0;j<3;j++){
  const relative=(j?pose[`d0_${j-1}`]:pose.base).clone().invert().multiply(pose[`d0_${j}`]);
  const angle=new T.Quaternion().setFromRotationMatrix(relative).angleTo(new T.Quaternion());
  assert(Math.abs(T.MathUtils.radToDeg(angle)-(j===segment?40:0))<.001);
 }
}
console.log(`Validated ${count} actions in ${catalogue.length} regions, ${muscles.size} muscle guides, ${models.size} source meshes and joint contact paths.`);
